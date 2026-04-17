import io
import json
import logging
import numpy as np
from typing import Optional
from PIL import Image

logger = logging.getLogger(__name__)


class FaceService:
    """
    Servicio de verificación facial.
    Usa DeepFace con el modelo Facenet512, el más robusto para comparar
    fotos de documentos (baja calidad, diferente iluminación) con capturas
    de webcam en tiempo real.
    """

    MODEL_NAME = "Facenet512"
    DISTANCE_METRIC = "cosine"

    @staticmethod
    def _bytes_to_image(image_bytes: bytes) -> np.ndarray:
        """Convierte bytes de imagen a array numpy que acepta DeepFace."""
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        return np.array(img)

    @classmethod
    def generate_embedding(cls, image_bytes: bytes) -> Optional[list[float]]:
        """
        Genera el embedding facial (vector de 512 dimensiones) de una imagen.
        Retorna None si no detecta ningún rostro.
        """
        try:
            from deepface import DeepFace
            img_array = cls._bytes_to_image(image_bytes)
            embeddings = DeepFace.represent(
                img_path=img_array,
                model_name=cls.MODEL_NAME,
                enforce_detection=True,
                detector_backend="retinaface",
            )
            if embeddings:
                return embeddings[0]["embedding"]  # Lista de 512 floats
            return None
        except Exception as e:
            logger.warning(f"No se detectó rostro en la imagen: {e}")
            return None

    @classmethod
    def verify_identity(
        cls,
        live_image_bytes: bytes,
        reference_embedding: list[float],
        threshold: float = 0.45,
    ) -> dict:
        """
        Verifica si la imagen en vivo corresponde al embedding de referencia.

        Retorna:
            {
                "verified": bool,
                "distance": float,       # Distancia coseno (0 = idéntico, 1 = completamente diferente)
                "similarity_score": float, # 1 - distance (más fácil de interpretar)
                "face_count": int,
            }
        """
        try:
            from deepface import DeepFace
            img_array = cls._bytes_to_image(live_image_bytes)

            # Generar embedding de la imagen en vivo
            live_embeddings = DeepFace.represent(
                img_path=img_array,
                model_name=cls.MODEL_NAME,
                enforce_detection=True,
                detector_backend="retinaface",
            )

            if not live_embeddings:
                return {
                    "verified": False,
                    "distance": 1.0,
                    "similarity_score": 0.0,
                    "face_count": 0,
                    "error": "No se detectó ningún rostro en la imagen",
                }

            face_count = len(live_embeddings)

            # Calcular distancia coseno entre embedding en vivo y referencia
            live_vec = np.array(live_embeddings[0]["embedding"])
            ref_vec = np.array(reference_embedding)

            # Distancia coseno: 1 - similaridad coseno
            cosine_distance = float(
                1 - np.dot(live_vec, ref_vec) / (np.linalg.norm(live_vec) * np.linalg.norm(ref_vec))
            )

            verified = cosine_distance <= threshold

            return {
                "verified": verified,
                "distance": cosine_distance,
                "similarity_score": round(1 - cosine_distance, 4),
                "face_count": face_count,
            }

        except Exception as e:
            logger.error(f"Error en verificación de identidad: {e}")
            return {
                "verified": False,
                "distance": 1.0,
                "similarity_score": 0.0,
                "face_count": 0,
                "error": str(e),
            }

    @classmethod
    def count_faces(cls, image_bytes: bytes) -> int:
        """
        Cuenta cuántos rostros hay en la imagen.
        Usado durante el monitoreo para detectar terceras personas.
        """
        try:
            from deepface import DeepFace
            img_array = cls._bytes_to_image(image_bytes)
            faces = DeepFace.extract_faces(
                img_path=img_array,
                detector_backend="retinaface",
                enforce_detection=False,
            )
            return len([f for f in faces if f.get("confidence", 0) > 0.9])
        except Exception as e:
            logger.warning(f"Error contando rostros: {e}")
            return 0

    @classmethod
    def check_face_present(cls, image_bytes: bytes) -> bool:
        """Verifica si hay al menos un rostro en la imagen."""
        return cls.count_faces(image_bytes) >= 1
