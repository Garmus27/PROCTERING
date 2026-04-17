import logging
from typing import Optional
import numpy as np
from PIL import Image
import io

logger = logging.getLogger(__name__)

# Clases de COCO que interesan para proctoring
PROHIBITED_CLASSES = {
    "cell phone": "phone",
    "book": "book",
    "laptop": "laptop",
    "tablet": "tablet",
    "remote": "remote",
}

PERSON_CLASS = "person"


class AIDetectionService:
    """
    Servicio de detección de objetos usando YOLOv8.
    Analiza imágenes para detectar objetos prohibidos y personas adicionales.
    """

    _model = None

    @classmethod
    def _get_model(cls):
        """Lazy loading del modelo YOLO (solo se carga la primera vez)."""
        if cls._model is None:
            try:
                from ultralytics import YOLO
                from app.core.config import get_settings
                settings = get_settings()
                cls._model = YOLO(settings.YOLO_MODEL_PATH)
                logger.info("Modelo YOLOv8 cargado correctamente")
            except Exception as e:
                logger.error(f"Error cargando modelo YOLO: {e}")
                return None
        return cls._model

    @classmethod
    def analyze_image(cls, image_bytes: bytes) -> dict:
        """
        Analiza una imagen en busca de objetos prohibidos y personas.

        Retorna:
        {
            "phone_detected": bool,
            "book_detected": bool,
            "person_count": int,          # Total de personas detectadas
            "second_person_detected": bool,
            "prohibited_objects": list[str],
            "detections": list[dict],     # Todas las detecciones con confianza
            "error": str | None
        }
        """
        result = {
            "phone_detected": False,
            "book_detected": False,
            "person_count": 0,
            "second_person_detected": False,
            "prohibited_objects": [],
            "detections": [],
            "error": None,
        }

        model = cls._get_model()
        if model is None:
            result["error"] = "Modelo YOLO no disponible"
            return result

        try:
            from app.core.config import get_settings
            settings = get_settings()

            img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            img_array = np.array(img)

            predictions = model(img_array, conf=settings.YOLO_CONFIDENCE, verbose=False)

            for pred in predictions:
                for box in pred.boxes:
                    class_id = int(box.cls[0])
                    class_name = model.names[class_id].lower()
                    confidence = float(box.conf[0])
                    bbox = box.xyxy[0].tolist()

                    detection = {
                        "class": class_name,
                        "confidence": round(confidence, 3),
                        "bbox": [round(x, 1) for x in bbox],
                    }
                    result["detections"].append(detection)

                    # Contar personas
                    if class_name == PERSON_CLASS:
                        result["person_count"] += 1

                    # Verificar objetos prohibidos
                    if class_name in PROHIBITED_CLASSES:
                        mapped_name = PROHIBITED_CLASSES[class_name]
                        result["prohibited_objects"].append(mapped_name)
                        if mapped_name == "phone":
                            result["phone_detected"] = True
                        elif mapped_name == "book":
                            result["book_detected"] = True

            # Segunda persona: si hay más de 1 persona
            result["second_person_detected"] = result["person_count"] > 1

        except Exception as e:
            logger.error(f"Error en análisis YOLO: {e}")
            result["error"] = str(e)

        return result

    @classmethod
    def get_severity_events(cls, analysis: dict) -> list[dict]:
        """
        Convierte el resultado del análisis en lista de eventos de proctoring
        listos para ser registrados.
        """
        from app.models.session import EventType, Severity
        events = []

        if analysis.get("phone_detected"):
            events.append({
                "event_type": EventType.PHONE_DETECTED,
                "severity": Severity.HIGH,
                "description": "Celular detectado en la imagen",
                "ai_metadata": {"detections": analysis["detections"]},
            })

        if analysis.get("second_person_detected"):
            events.append({
                "event_type": EventType.SECOND_FACE_DETECTED,
                "severity": Severity.HIGH,
                "description": f"Se detectaron {analysis['person_count']} personas",
                "ai_metadata": {"person_count": analysis["person_count"]},
            })

        if analysis.get("book_detected"):
            events.append({
                "event_type": EventType.BOOK_DETECTED,
                "severity": Severity.HIGH,
                "description": "Libro/apunte detectado en la imagen",
                "ai_metadata": {"detections": analysis["detections"]},
            })

        return events
