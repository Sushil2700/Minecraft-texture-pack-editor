let currentZip = null;
let currentPath = null;
let currentImage = null;
let canvas = null;
let ctx = null;
let zoom = 10; // Initial zoom level
let isDrawing = false;
let currentTool = 'pencil'; // 'pencil', 'eraser'
let currentColor = '#000000';
let undoStack = [];
let redoStack = [];
const MAX_HISTORY = 50; // More than 5, covering "at least 5"

document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('fileInput');
    const searchInput = document.getElementById('searchInput');
    const assetGrid = document.getElementById('assetGrid');
    const downloadBtn = document.getElementById('downloadBtn');
    
    // Editor Elements
    const editorModal = document.getElementById('editorModal');
    const closeBtn = document.querySelector('.close');
    const saveImageBtn = document.getElementById('saveImageBtn');
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    const pencilBtn = document.getElementById('pencilTool');
    const eraserBtn = document.getElementById('eraserTool');
    const colorPicker = document.getElementById('colorPicker');
    const zoomInBtn = document.getElementById('zoomIn');
    const zoomOutBtn = document.getElementById('zoomOut');
    const zoomLevelSpan = document.getElementById('zoomLevel');
    
    canvas = document.getElementById('editorCanvas');
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;

    // --- Import Logic ---
    fileInput.addEventListener('change', async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        try {
            const arrayBuffer = await file.arrayBuffer();
            const zip = new JSZip();
            currentZip = await zip.loadAsync(arrayBuffer);

            // Clear previous grid
            assetGrid.innerHTML = '';
            downloadBtn.disabled = false;
            searchInput.style.display = 'inline-block';

            // Process files
            const promises = [];
            currentZip.forEach((relativePath, zipEntry) => {
                if (!zipEntry.dir && relativePath.startsWith('assets/minecraft/textures/') && relativePath.endsWith('.png')) {
                    promises.push(processImage(relativePath, zipEntry));
                }
            });

            await Promise.all(promises);

        } catch (error) {
            console.error("Error reading zip file:", error);
            alert("Failed to load resource pack.");
        }
    });

    async function processImage(path, entry) {
        const blob = await entry.async('blob');
        const imgUrl = URL.createObjectURL(blob);
        
        const div = document.createElement('div');
        div.className = 'asset-item';
        div.dataset.path = path; 

        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = path;
        
        const name = document.createElement('span');
        name.className = 'asset-name';
        name.textContent = path.split('/').pop();

        div.appendChild(img);
        div.appendChild(name);
        
        div.addEventListener('click', () => {
             openEditor(path, imgUrl);
        });

        document.getElementById('assetGrid').appendChild(div);
    }
    
    // --- Search Logic ---
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const items = document.querySelectorAll('.asset-item');
        
        items.forEach(item => {
            const path = item.dataset.path.toLowerCase();
            if (path.includes(query)) {
                item.style.display = 'block';
            } else {
                item.style.display = 'none';
            }
        });
    });

    // --- Editor Logic ---

    function openEditor(path, imgUrl) {
        currentPath = path;
        editorModal.classList.remove('hidden');
        
        const img = new Image();
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            
            // Init History
            undoStack = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
            redoStack = [];
            updateUndoRedoButtons();
            
            updateZoom();
        };
        img.src = imgUrl;
        currentImage = img;
    }

    function closeEditor() {
        editorModal.classList.add('hidden');
        currentPath = null;
        currentImage = null;
    }

    closeBtn.addEventListener('click', closeEditor);

    // Tools
    pencilBtn.addEventListener('click', () => setTool('pencil'));
    eraserBtn.addEventListener('click', () => setTool('eraser'));
    
    colorPicker.addEventListener('input', (e) => {
        currentColor = e.target.value;
    });

    function setTool(tool) {
        currentTool = tool;
        pencilBtn.classList.toggle('active', tool === 'pencil');
        eraserBtn.classList.toggle('active', tool === 'eraser');
    }

    // Zoom
    zoomInBtn.addEventListener('click', () => {
        zoom += 1;
        updateZoom();
    });

    zoomOutBtn.addEventListener('click', () => {
        if (zoom > 1) {
            zoom -= 1;
            updateZoom();
        }
    });

    function updateZoom() {
        canvas.style.width = `${canvas.width * zoom}px`;
        canvas.style.height = `${canvas.height * zoom}px`;
        zoomLevelSpan.textContent = `${zoom}x`;
    }

    // Drawing & History

    function saveState() {
        // Limit stack size
        if (undoStack.length >= MAX_HISTORY) {
            undoStack.shift();
        }
        undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
        redoStack = []; // Clear redo on new action
        updateUndoRedoButtons();
    }

    function updateUndoRedoButtons() {
        undoBtn.disabled = undoStack.length <= 1; // Need initial state + at least one change
        redoBtn.disabled = redoStack.length === 0;
    }

    undoBtn.addEventListener('click', () => {
        if (undoStack.length > 1) {
            const currentState = undoStack.pop();
            redoStack.push(currentState);
            const prevState = undoStack[undoStack.length - 1];
            ctx.putImageData(prevState, 0, 0);
            updateUndoRedoButtons();
        }
    });

    redoBtn.addEventListener('click', () => {
        if (redoStack.length > 0) {
            const nextState = redoStack.pop();
            undoStack.push(nextState);
            ctx.putImageData(nextState, 0, 0);
            updateUndoRedoButtons();
        }
    });

    function getMousePos(evt) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: Math.floor((evt.clientX - rect.left) / zoom),
            y: Math.floor((evt.clientY - rect.top) / zoom)
        };
    }

    function drawPixel(x, y) {
        if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;
        
        if (currentTool === 'pencil') {
            ctx.fillStyle = currentColor;
            ctx.fillRect(x, y, 1, 1);
        } else if (currentTool === 'eraser') {
            ctx.clearRect(x, y, 1, 1);
        }
    }

    canvas.addEventListener('mousedown', (e) => {
        isDrawing = true;
        const pos = getMousePos(e);
        drawPixel(pos.x, pos.y);
    });

    canvas.addEventListener('mousemove', (e) => {
        if (!isDrawing) return;
        const pos = getMousePos(e);
        drawPixel(pos.x, pos.y);
    });

    window.addEventListener('mouseup', () => {
        if (isDrawing) {
            isDrawing = false;
            saveState();
        }
    });

    // Handle mouse leaving the window or canvas to stop drawing
    canvas.addEventListener('mouseleave', () => {
         if (isDrawing) {
            isDrawing = false;
            saveState();
        }
    });

    // Save Image
    saveImageBtn.addEventListener('click', () => {
        if (!currentZip || !currentPath) return;
        
        canvas.toBlob((blob) => {
            // Update zip
            currentZip.file(currentPath, blob);
            
            // Update grid thumbnail
            const newUrl = URL.createObjectURL(blob);
            // In case the selector needs escaping for special characters, but standard paths are fine
            // We use the data attribute we set earlier
            // Note: querySelector with attribute value containing slashes might need quotes
            const gridItem = document.querySelector(`.asset-item[data-path="${CSS.escape(currentPath)}"] img`);
            if (gridItem) {
                gridItem.src = newUrl;
            }
            
            closeEditor();
        }, 'image/png');
    });
    
    // Download Pack
    downloadBtn.addEventListener('click', async () => {
         if (!currentZip) return;
         
         try {
             const content = await currentZip.generateAsync({type:"blob"});
             saveAs(content, "updated_resource_pack.zip");
         } catch (e) {
             console.error("Error generating zip:", e);
             alert("Failed to generate zip file.");
         }
    });
});
