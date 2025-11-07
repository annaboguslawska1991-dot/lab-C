// ====================================================================
// Zmienne Globalne i Konfiguracja
// ====================================================================

let myMap;
let locationMarker = null;
let isGameStarted = false;

const PIECES_PER_ROW = 4;
const PIECES_COUNT = PIECES_PER_ROW * PIECES_PER_ROW; // 16 elementów
// Docelowy rozmiar kwadratowej mapy rastrowej (MUSI pasować do CSS!)
const TARGET_SIZE = 400;

// ====================================================================
// 1. Inicjalizacja Aplikacji
// ====================================================================

document.addEventListener('DOMContentLoaded', () => {

    // Upewnij się, że element docelowy mapy ma stałe wymiary w CSS!
    const MAP_ID = 'map';

    // Inicjalizacja Mapy Leaflet (Użycie widoku początkowego)
    myMap = L.map(MAP_ID).setView([52.2297, 21.0122], 14); // Warszawa

    // Dodanie warstwy (możesz zmienić na 'OpenStreetMap.DE' jeśli wolisz)
    // UWAGA: Warstwy providera (jak Esri.WorldImagery) wymagają dodatkowej biblioteki 'leaflet-providers'
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(myMap);

    // Inicjalizacja pustych slotów docelowych
    createPuzzleTargetSlots();

    // Podłączenie zdarzeń do przycisków
    document.getElementById('getLocation').addEventListener('click', getLocation);
    document.getElementById('saveButton').addEventListener('click', downloadMap);
});

// ====================================================================
// 2. Geolocation API (Moja lokalizacja)
// ====================================================================

function getLocation() {
    if (!navigator.geolocation) {
        alert("Twoja przeglądarka nie obsługuje Geolocation API.");
        return;
    }

    // Opcje, w tym wymagany dla labu 'enableHighAccuracy'
    const options = {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
    };

    navigator.geolocation.getCurrentPosition(showPosition, handleError, options);
}

function showPosition(position) {
    const lat = position.coords.latitude;
    const lon = position.coords.longitude;

    // 1. Wycentrowanie mapy na pobranej lokalizacji
    myMap.setView([lat, lon], 17); // Większe przybliżenie

    // 2. Usunięcie starego markera i dodanie nowego
    if (locationMarker) {
        myMap.removeLayer(locationMarker);
    }
    locationMarker = L.marker([lat, lon]).addTo(myMap)
        .bindPopup(`Twoja Lokalizacja: ${lat.toFixed(4)}, ${lon.toFixed(4)}`).openPopup();

    console.log(`Lokalizacja pobrana i wycentrowana. Współrzędne: ${lat.toFixed(6)}, ${lon.toFixed(6)}`);
}

function handleError(error) {
    let message = "Wystąpił błąd Geolocation: ";
    if (error.code === error.PERMISSION_DENIED) {
        message += "Odmowa udostępnienia lokalizacji (Wymaganie LAB C).";
    } else if (error.code === error.TIMEOUT) {
        message += "Przekroczono czas oczekiwania na lokalizację.";
    } else {
        message += `Nieznany błąd (${error.code}).`;
    }
    console.error(message);
    alert(message);
}

// ====================================================================
// 3. Eksport Mapy i Tworzenie Puzzli
// ====================================================================

function downloadMap() {
    if (isGameStarted) {
        alert("Gra jest już rozpoczęta. Ułóż obecne puzzle!");
        return;
    }

    // Upewnij się, że element canvas jest kwadratowy
    const canvasElement = document.getElementById('map-canvas');
    canvasElement.width = TARGET_SIZE;
    canvasElement.height = TARGET_SIZE;

    // Użycie leafletImage do konwersji widoku Leaflet do Canvas
    // UWAGA: Wymaga dołączenia <script src="https://unpkg.com/leaflet-image/leaflet-image.js"></script>
    if (typeof leafletImage === 'undefined') {
        alert("Błąd: Biblioteka leaflet-image nie została załadowana. Sprawdź, czy jest w HTML.");
        return;
    }

    leafletImage(myMap, function (err, canvas) {
        if (err) {
            console.error("Błąd eksportu mapy:", err);
            alert("Błąd eksportu mapy. Sprawdź konsolę i serwer proxy, jeśli używasz niestandardowych kafelków.");
            return;
        }

        const rasterContext = canvasElement.getContext("2d");

        // Rysujemy obraz na docelowym Canvas, skalując go do TARGET_SIZE x TARGET_SIZE
        rasterContext.drawImage(canvas,
            0, 0, canvas.width, canvas.height,
            0, 0, TARGET_SIZE, TARGET_SIZE);

        console.log("Mapa rastrowa została pomyślnie zapisana do Canvas.");

        // Cięcie rastra na 16 puzzli
        createPuzzlePieces(canvasElement);
        isGameStarted = true;
    });
}

function createPuzzlePieces(sourceCanvas) {
    const puzzleContainer = document.getElementById('scatter-area');
    puzzleContainer.innerHTML = '';

    const pieceSize = TARGET_SIZE / PIECES_PER_ROW;

    let pieces = [];
    let puzzleIndex = 0;

    for (let row = 0; row < PIECES_PER_ROW; row++) {
        for (let col = 0; col < PIECES_PER_ROW; col++) {

            // 1. Utwórz nowy Canvas dla pojedynczego kawałka (aby go wyciąć)
            const pieceCanvas = document.createElement('canvas');
            pieceCanvas.width = pieceSize;
            pieceCanvas.height = pieceSize;
            const pieceContext = pieceCanvas.getContext('2d');

            // 2. Wytnij fragment mapy rastrowej
            pieceContext.drawImage(sourceCanvas,
                col * pieceSize, row * pieceSize, pieceSize, pieceSize, // Źródło: wycinek
                0, 0, pieceSize, pieceSize                             // Cel: cały kawałek canvas
            );

            // 3. Utwórz element HTML (div) reprezentujący puzzle
            const puzzlePiece = document.createElement('div');
            puzzlePiece.className = 'puzzle-piece';
            puzzlePiece.draggable = true;

            // Konwersja Canvas na tło CSS
            const pieceDataURL = pieceCanvas.toDataURL();
            puzzlePiece.style.backgroundImage = `url(${pieceDataURL})`;
            puzzlePiece.style.width = `${pieceSize}px`;
            puzzlePiece.style.height = `${pieceSize}px`;

            // 4. Dodanie atrybutu danych do weryfikacji pozycji
            puzzlePiece.setAttribute('data-index', puzzleIndex);

            // Dodanie zdarzeń Drag & Drop do przeciąganego elementu
            puzzlePiece.addEventListener('dragstart', handleDragStart);

            pieces.push(puzzlePiece);
            puzzleIndex++;
        }
    }

    // 5. Wymieszanie elementów (Fisher-Yates shuffle)
    for (let i = pieces.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }

    // 6. Umieszczenie wymieszanych puzzli w "scatter-area"
    pieces.forEach(piece => {
        puzzleContainer.appendChild(piece);
    });

    console.log("Puzzle zostały pocięte, wymieszane i umieszczone na stole.");
}

// ====================================================================
// 4. Mechanizm Drag & Drop
// ====================================================================

function createPuzzleTargetSlots() {
    const targetArea = document.getElementById('puzzle-area');
    targetArea.innerHTML = '';

    const slotSize = TARGET_SIZE / PIECES_PER_ROW;

    for (let i = 0; i < PIECES_COUNT; i++) {
        const slot = document.createElement('div');
        slot.className = 'puzzle-slot';
        slot.setAttribute('data-target-index', i);
        slot.style.width = `${slotSize}px`;
        slot.style.height = `${slotSize}px`;

        // Inicjalizacja niezbędnych zdarzeń celów (droppable targets)
        slot.addEventListener('dragover', e => e.preventDefault()); // Umożliwia upuszczenie
        slot.addEventListener('drop', handleDrop);

        targetArea.appendChild(slot);
    }
}

function handleDragStart(e) {
    // Przechowujemy indeks puzzla (jego poprawne miejsce) w danych przeciągania
    e.dataTransfer.setData('text/plain', e.target.getAttribute('data-index'));
    e.dataTransfer.effectAllowed = 'move';
    // Opcjonalne do sprawozdania: Dodaj klasę do wizualizacji przeciągania
    // e.target.classList.add('is-dragging');
}

function handleDrop(e) {
    e.preventDefault();

    // Upewniamy się, że upuszczamy na pusty slot
    if (e.currentTarget.querySelector('.puzzle-piece')) {
        return; // Slot jest już zajęty
    }

    const draggedIndex = e.dataTransfer.getData('text/plain');
    const targetIndex = e.currentTarget.getAttribute('data-target-index');
    const draggedPiece = document.querySelector(`.puzzle-piece[data-index="${draggedIndex}"]`);

    // Weryfikacja: Czy upuszczony element ma poprawny indeks (data-index == data-target-index)
    if (draggedIndex === targetIndex) {

        // 1. Poprawne umieszczenie
        e.currentTarget.appendChild(draggedPiece);

        // Opcjonalnie: usuń możliwość przeciągania z poprawnie ułożonego puzzla
        draggedPiece.draggable = false;

        // 2. Weryfikacja zwycięstwa
        checkWinCondition();
    } else {
        // Niewłaściwe miejsce (można zaimplementować 'swap', ale LAB C wymaga weryfikacji pozycji)
        console.log(`Błędne miejsce. Puzzle ${draggedIndex} nie pasuje do slotu ${targetIndex}.`);
    }
}

// ====================================================================
// 5. Weryfikacja Zwycięstwa i Powiadomienia
// ====================================================================

function checkWinCondition() {
    const allSlots = document.querySelectorAll('.puzzle-slot');
    let isWin = true;

    allSlots.forEach(slot => {
        const targetIndex = slot.getAttribute('data-target-index');
        const childPiece = slot.querySelector('.puzzle-piece');

        // Sprawdza, czy slot jest pusty lub czy umieszczony puzzel ma zły indeks
        if (!childPiece || childPiece.getAttribute('data-index') !== targetIndex) {
            isWin = false;
        }
    });

    if (isWin) {
        console.log("Gratulacje! Wszystkie puzzle ułożone poprawnie!");
        showSystemNotification("Sukces LAB C!", "Wszystkie elementy mapy zostały poprawnie ułożone.");
        isGameStarted = false; // Reset gry (opcjonalnie)
    }
}

function showSystemNotification(title, body) {
    // Sprawdzenie i prośba o zgodę na wyświetlanie powiadomień
    if (Notification.permission === "granted") {
        new Notification(title, { body: body });
    } else if (Notification.permission !== "denied") {
        // Krok do sprawozdania: Prośba o zgodę na wyświetlanie powiadomień
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                new Notification(title, { body: body });
            }
        });
    }
}