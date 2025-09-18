let blinkCount = 0;
let mouthCount = 0;
let eyebrowCount = 0;

let lastBlink = false;
let lastMouth = false;
let lastEyebrow = false;

let detectionActive = false;

const videoElement = document.getElementById("video");
const canvasElement = document.getElementById("output");
const canvasCtx = canvasElement.getContext("2d");

// Elementos de UI
const startCameraBtn = document.getElementById("startCamera");
const stopDetectionBtn = document.getElementById("stopDetection");
const resetCountersBtn = document.getElementById("resetCounters");

// Inicializar UI
startCameraBtn.addEventListener("click", startCamera);
stopDetectionBtn.addEventListener("click", stopDetection);
resetCountersBtn.addEventListener("click", resetCounters);

// Actualizar contadores en la UI
const updateCounters = () => {
  document.getElementById("blinkCount").textContent = blinkCount;
  document.getElementById("mouthCount").textContent = mouthCount;
  document.getElementById("eyebrowCount").textContent = eyebrowCount;
};

// Distancia euclidiana
function distance(a, b) {
  return Math.sqrt(
    (a.x - b.x) ** 2 +
    (a.y - b.y) ** 2 +
    (a.z - b.z) ** 2
  );
}

// --- Detección de cejas ---
function detectarCejas(landmarks) {
  // Puntos de referencia para la altura total de la cara
  const topOfHead = landmarks[10];
  const chin = landmarks[152];
  const faceHeight = distance(topOfHead, chin);

  // Puntos de la ceja y ojo izquierdo
  const leftEyebrowTop = landmarks[105];
  const leftEyeTop = landmarks[159];
  const leftDist = distance(leftEyebrowTop, leftEyeTop);
  const normalizedLeft = leftDist / faceHeight;

  // Puntos de la ceja y ojo derecho
  const rightEyebrowTop = landmarks[334];
  const rightEyeTop = landmarks[386];
  const rightDist = distance(rightEyebrowTop, rightEyeTop);
  const normalizedRight = rightDist / faceHeight;

  // Promedio para mayor estabilidad
  const eyebrowAvg = (normalizedLeft + normalizedRight) / 2.0;

  const EYEBROW_THRESH = 0.175; // puedes ajustar este valor

  if (eyebrowAvg > EYEBROW_THRESH && !lastEyebrow) {
    eyebrowCount++;
    lastEyebrow = true;
  } else if (eyebrowAvg <= EYEBROW_THRESH) {
    lastEyebrow = false;
  }
}

// --- Manejo de resultados de FaceMesh ---
function onResults(results) {
  if (!detectionActive) return;
  
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

  if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
    const landmarks = results.multiFaceLandmarks[0];

    // Dibujar puntos
    drawConnectors(canvasCtx, landmarks, FACEMESH_TESSELATION, {color: '#C0C0C070', lineWidth: 1});

    // --- PARPADEO ---
    const leftEye = distance(landmarks[386], landmarks[374]);
    const rightEye = distance(landmarks[159], landmarks[145]);
    const eyeAvg = (leftEye + rightEye) / 2;

    if (eyeAvg < 0.015 && !lastBlink) {
      blinkCount++;
      lastBlink = true;
    } else if (eyeAvg >= 0.015) {
      lastBlink = false;
    }

    // --- BOCA ---
    const mouth = distance(landmarks[13], landmarks[14]);
    if (mouth > 0.06 && !lastMouth) {
      mouthCount++;
      lastMouth = true;
    } else if (mouth <= 0.06) {
      lastMouth = false;
    }

    // --- CEJAS ---
    detectarCejas(landmarks);
  }

  updateCounters();
  canvasCtx.restore();
}

// Configuración de FaceMesh
const faceMesh = new FaceMesh({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
});
faceMesh.setOptions({
  maxNumFaces: 1,
  refineLandmarks: true,
  minDetectionConfidence: 0.5,
  minTrackingConfidence: 0.5
});
faceMesh.onResults(onResults);

// Cámara
let camera = null;

function startCamera() {
  if (camera) {
    camera.stop();
  }
  
  camera = new Camera(videoElement, {
    onFrame: async () => {
      if (detectionActive) {
        await faceMesh.send({ image: videoElement });
      }
    },
    width: 640,
    height: 480
  });
  
  detectionActive = true;
  camera.start();
  
  startCameraBtn.disabled = true;
  stopDetectionBtn.disabled = false;
}

function stopDetection() {
  detectionActive = false;
  startCameraBtn.disabled = false;
  stopDetectionBtn.disabled = true;
}

function resetCounters() {
  blinkCount = 0;
  mouthCount = 0;
  eyebrowCount = 0;
  updateCounters();
}

// Iniciar cámara automáticamente
window.addEventListener('load', () => {
  setTimeout(startCamera, 500);
});
