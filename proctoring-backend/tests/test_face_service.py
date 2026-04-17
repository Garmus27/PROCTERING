"""
Tests para FaceService.
Usan imágenes sintéticas para no depender de modelos descargados en CI.
Para tests de integración real, usar fixtures con fotos reales.
"""
import pytest
import numpy as np
from unittest.mock import patch, MagicMock
from PIL import Image
import io


def _create_test_image(color=(128, 128, 128), size=(224, 224)) -> bytes:
    """Crea una imagen de prueba en memoria."""
    img = Image.new("RGB", size, color=color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


class TestFaceService:

    def test_bytes_to_image(self):
        from app.services.face_service import FaceService
        img_bytes = _create_test_image()
        arr = FaceService._bytes_to_image(img_bytes)
        assert arr.shape == (224, 224, 3)
        assert arr.dtype == np.uint8

    @patch("app.services.face_service.DeepFace")
    def test_generate_embedding_success(self, mock_deepface):
        mock_deepface.represent.return_value = [{"embedding": [0.1] * 512}]
        from app.services.face_service import FaceService
        embedding = FaceService.generate_embedding(_create_test_image())
        assert embedding is not None
        assert len(embedding) == 512

    @patch("app.services.face_service.DeepFace")
    def test_generate_embedding_no_face(self, mock_deepface):
        mock_deepface.represent.side_effect = ValueError("Face could not be detected")
        from app.services.face_service import FaceService
        embedding = FaceService.generate_embedding(_create_test_image())
        assert embedding is None

    def test_verify_identity_same_embedding(self):
        """Verificación con el mismo embedding debe dar verified=True."""
        from app.services.face_service import FaceService
        reference = list(np.random.rand(512).astype(float))

        with patch.object(FaceService, "_bytes_to_image", return_value=np.zeros((224, 224, 3))):
            import sys
            mock_df = MagicMock()
            mock_df.represent.return_value = [{"embedding": reference}]
            with patch.dict(sys.modules, {"deepface": MagicMock(DeepFace=mock_df)}):
                result = FaceService.verify_identity(
                    live_image_bytes=_create_test_image(),
                    reference_embedding=reference,
                    threshold=0.45,
                )
        assert result["verified"] is True
        assert result["distance"] < 0.01  # Mismo vector → distancia ~0

    def test_cosine_distance_different_vectors(self):
        """Vectores ortogonales deben tener distancia coseno = 1."""
        v1 = np.array([1.0, 0.0, 0.0])
        v2 = np.array([0.0, 1.0, 0.0])
        distance = 1 - np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2))
        assert abs(distance - 1.0) < 1e-9


class TestScoreService:

    @pytest.mark.asyncio
    async def test_deduct_score(self):
        from app.core.redis_client import SessionStateManager
        session_id = 99999

        with patch.object(SessionStateManager, "get_confidence_score", return_value=100), \
             patch.object(SessionStateManager, "update_field") as mock_update:
            new_score = await SessionStateManager.deduct_score(session_id, 15)
            assert new_score == 85

    def test_penalty_map_values(self):
        from app.services.score_service import PENALTY_MAP
        from app.models.session import Severity
        assert PENALTY_MAP[Severity.HIGH] == 50
        assert PENALTY_MAP[Severity.MEDIUM] == 15
        assert PENALTY_MAP[Severity.LOW] == 5
        assert PENALTY_MAP[Severity.INFO] == 0
