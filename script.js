// ==========================================
// CUBEVISION 3D — CAMERA + COLOR DETECTION
// ==========================================

const camera = document.getElementById("camera");
const cameraPlaceholder = document.getElementById("cameraPlaceholder");
const startCameraBtn = document.getElementById("startCameraBtn");
const captureBtn = document.getElementById("captureBtn");
const mirrorToggle = document.getElementById("mirrorToggle");
const scanGrid = document.querySelector(".scan-grid");

let cameraStream = null;


// ==========================================
// START CAMERA
// ==========================================

async function startCamera() {
    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        camera.srcObject = cameraStream;

        await camera.play();

        cameraPlaceholder.style.display = "none";
        camera.style.display = "block";
        scanGrid.style.opacity = "1";

        captureBtn.disabled = false;

        startCameraBtn.innerHTML = "✅ Camera Active";
        startCameraBtn.disabled = true;

        updateMirror();

        console.log("Camera started successfully");

    } catch (error) {
        console.error("Camera error:", error);

        alert(
            "Camera start nahi hua. Browser ki camera permission check karo."
        );
    }
}


// ==========================================
// MIRROR PREVIEW
// ==========================================

function updateMirror() {
    camera.style.transform = mirrorToggle.checked
        ? "scaleX(-1)"
        : "scaleX(1)";
}


// ==========================================
// RGB TO HSV
// ==========================================

function rgbToHsv(r, g, b) {

    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);

    const difference = max - min;

    let h = 0;
    let s = max === 0 ? 0 : difference / max;
    let v = max;

    if (difference !== 0) {

        if (max === r) {
            h = 60 * (((g - b) / difference) % 6);
        }

        else if (max === g) {
            h = 60 * (((b - r) / difference) + 2);
        }

        else {
            h = 60 * (((r - g) / difference) + 4);
        }
    }

    if (h < 0) {
        h += 360;
    }

    return {
        h,
        s: s * 100,
        v: v * 100
    };
}


// ==========================================
// CLASSIFY RUBIK'S CUBE COLOR
// ==========================================

function classifyColor(r, g, b) {

    const { h, s, v } = rgbToHsv(r, g, b);

    // White
    if (s < 30 && v > 45) {
        return "white";
    }

    // Red
    if (h < 12 || h >= 345) {
        return "red";
    }

    // Orange
    if (h >= 12 && h < 35) {
        return "orange";
    }

    // Yellow
    if (h >= 35 && h < 70) {
        return "yellow";
    }

    // Green
    if (h >= 70 && h < 170) {
        return "green";
    }

    // Blue
    if (h >= 170 && h < 270) {
        return "blue";
    }

    return "unknown";
}


// ==========================================
// AVERAGE PIXELS FROM SAMPLE AREA
// ==========================================

function getAverageColor(context, x, y, size = 20) {

    const half = Math.floor(size / 2);

    const safeX = Math.max(
        0,
        Math.min(x - half, context.canvas.width - size)
    );

    const safeY = Math.max(
        0,
        Math.min(y - half, context.canvas.height - size)
    );

    const imageData = context.getImageData(
        safeX,
        safeY,
        size,
        size
    );

    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;

    for (let i = 0; i < imageData.data.length; i += 4) {

        r += imageData.data[i];
        g += imageData.data[i + 1];
        b += imageData.data[i + 2];

        count++;
    }

    return {
        r: Math.round(r / count),
        g: Math.round(g / count),
        b: Math.round(b / count)
    };
}


// ==========================================
// CAPTURE THE 9 GRID CELLS
// ==========================================

function captureFace() {

    if (!cameraStream || camera.readyState < 2) {
        alert("Pehle camera properly start hone do.");
        return;
    }


    // Hidden canvas
    const canvas = document.createElement("canvas");

    canvas.width = camera.videoWidth;
    canvas.height = camera.videoHeight;

    const context = canvas.getContext("2d", {
        willReadFrequently: true
    });


    /*
       IMPORTANT:

       Camera preview CSS mein object-fit: cover use karta hai.

       Isliye visible video aur original camera frame ke beech
       crop calculate karna zaroori hai.
    */

    context.drawImage(
        camera,
        0,
        0,
        canvas.width,
        canvas.height
    );


    const videoRect = camera.getBoundingClientRect();
    const gridRect = scanGrid.getBoundingClientRect();

    const videoWidth = camera.videoWidth;
    const videoHeight = camera.videoHeight;

    const displayedWidth = videoRect.width;
    const displayedHeight = videoRect.height;


    // object-fit: cover scale
    const coverScale = Math.max(
        displayedWidth / videoWidth,
        displayedHeight / videoHeight
    );

    const renderedWidth = videoWidth * coverScale;
    const renderedHeight = videoHeight * coverScale;

    const cropX = (renderedWidth - displayedWidth) / 2;
    const cropY = (renderedHeight - displayedHeight) / 2;


    // Grid position relative to video
    const relativeGridX =
        gridRect.left - videoRect.left;

    const relativeGridY =
        gridRect.top - videoRect.top;


    // Convert screen coordinates to actual camera pixels
    const actualGridX =
        (relativeGridX + cropX) / coverScale;

    const actualGridY =
        (relativeGridY + cropY) / coverScale;

    const actualGridWidth =
        gridRect.width / coverScale;

    const actualGridHeight =
        gridRect.height / coverScale;


    const cellWidth = actualGridWidth / 3;
    const cellHeight = actualGridHeight / 3;

    const results = [];


    // Read all 9 sticker centres
    for (let row = 0; row < 3; row++) {

        for (let col = 0; col < 3; col++) {

            let sampleX =
                actualGridX +
                (col + 0.5) * cellWidth;

            const sampleY =
                actualGridY +
                (row + 0.5) * cellHeight;


            // Mirror coordinate correction
            if (mirrorToggle.checked) {
                sampleX = videoWidth - sampleX;
            }


            const rgb = getAverageColor(
                context,
                Math.round(sampleX),
                Math.round(sampleY),
                24
            );

            const color = classifyColor(
                rgb.r,
                rgb.g,
                rgb.b
            );

            results.push({
                color,
                rgb
            });
        }
    }


    console.table(results);

    showResults(results);
}


// ==========================================
// SHOW RESULTS ON THE 3×3 GRID
// ==========================================

function showResults(results) {

    const cells = scanGrid.querySelectorAll("div");

    const colorMap = {
        red: "#ef4444",
        orange: "#f97316",
        yellow: "#facc15",
        green: "#22c55e",
        blue: "#3b82f6",
        white: "#f8fafc",
        unknown: "#64748b"
    };


    results.forEach((result, index) => {

        cells[index].style.background =
            colorMap[result.color];

        cells[index].style.opacity = "0.25";

        cells[index].title =
            `${result.color} | RGB(${result.rgb.r}, ${result.rgb.g}, ${result.rgb.b})`;
    });


    const detectedNames = results
        .map((result, index) =>
            `${index + 1}. ${result.color.toUpperCase()}`
        )
        .join("\n");


    alert(
        "9 stickers detected:\n\n" +
        detectedNames
    );
}


// ==========================================
// EVENT LISTENERS
// ==========================================

startCameraBtn.addEventListener(
    "click",
    startCamera
);

mirrorToggle.addEventListener(
    "change",
    updateMirror
);

captureBtn.addEventListener(
    "click",
    captureFace
);