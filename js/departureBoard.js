let departureBoardFontData = {};
let departureBoardTargetPosition = null;
let departureBoardActivePlacementItem = null;
let departureBoardPlacedItems = [];
let departureBoardSelectedPlacedItem = null;
let departureBoardCopiedPlacedItem = null;
let departureBoardIsPastingPlacedItem = false;
let departureBoardTime = {
    hour: 12,
    minute: 34
};
let departureBoardFrameWidth = 12;
let departureBoardFrameHeight = 2;
let departureBoardDisplays = [
    {
        id: 1,
        name: "一表示目を設定中",
        duration: 6,
        blinkOnTime: 1,
        blinkOffTime: 0.5,
        blinkCycleStart: Date.now(),
        width: 12,
        height: 2,
        defaultLanguage: "ja",
        placedItems: departureBoardPlacedItems,
        languageCycleStart: Date.now()
    }
];
let departureBoardActiveDisplayId = 1;
let departureBoardNextDisplayId = 2;
let departureBoardDisplayTimer = null;
let departureBoardIsPlaying = false;
let departureBoardAutoLanguageTimer = null;
let departureBoardDisplayUiInitialized = false;
let departureBoardBlinkTimer = null;
let departureBoardCatalogReady = false;
let departureBoardStationLayouts = [];
let departureBoardStationIndexPromise = null;
let departureBoardLoadedStationId = null;
let departureBoardLoadedStationPlatforms = [];
let departureBoardLoadedPlatformId = null;
let departureBoardStationTimetable = null;
let departureBoardCurrentPlatformDepartures = [];
let departureBoardSelectedDepartureId = null;
let departureBoardStationTimetableTimer = null;
let departureBoardApproachActive = false;
let departureBoardCustomStateSnapshot = null;
let departureBoardLayoutMode = "custom";

const departureBoardData = {
    upper: {
        type: "快速",
        destination: "東京",
        time: "23:15",
        line: "山手線",
        platform: "2番線"
    },

    lower: {
        type: "快速",
        destination: "新宿",
        time: "23:20",
        line: "中央線",
        platform: "1番線"
    }
};

const departureBoardCatalog = {};
const departureBoardSelectedData = {};

const departureBoardCategoryPaths = {
    type: "data/departureBoard/type.json",
    destination: "data/departureBoard/destination.json",
    time: "data/departureBoard/time.json",
    line: "data/departureBoard/line.json",
    trainName: "data/departureBoard/trainName.json",
    trainNumber: "data/departureBoard/trainNumber.json",
    platform: "data/departureBoard/platform.json",
    door: "data/departureBoard/door.json",
    cars: "data/departureBoard/cars.json",
    delay: "data/departureBoard/delay.json",
    next: "data/departureBoard/next.json",
    first: "data/departureBoard/first.json",
    greenCar: "data/departureBoard/greenCar.json",
    approach: "data/departureBoard/approach.json"
};

async function selectDepartureBoard() {
    const vehicleSelector = document.getElementById("vehicleSelector");
    const departureBoard = document.getElementById("departureBoard");
    const simulator = document.getElementById("simulator");
    const directionSidebar = document.getElementById("sidebar");
    radius = 2.5;
    pitch = 6;
    if (!vehicleSelector || !simulator || !directionSidebar || !departureBoard) {
        console.error("画面が見つかりません");
        return;
    }
    if (simulator.dataset.loadingDepartureBoard === "true") return;
    simulator.dataset.loadingDepartureBoard = "true";

    try {
        document.body.classList.add("simulatorMode");
        isDepartureBoard = true;
        clearInterval(scrollTimer);
        scrollTimer = null;
        await showScreenSmoothly(simulator, vehicleSelector);
        directionSidebar.hidden = true;
        departureBoard.hidden = false;
        ensureDepartureBoardDisplayUI();
        const canvas = document.getElementById("led");
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        sizeLed.width = departureBoardFrameWidth * 96;
        sizeLed.height = departureBoardFrameHeight * 96;
        cacheCanvas.width = sizeLed.width;
        cacheCanvas.height = sizeLed.height;
        slideTransitionCanvas.width = sizeLed.width;
        slideTransitionCanvas.height = sizeLed.height;
        isDepartureBoardActive = true;
        setVehicleSelectButton();
        await loadDepartureBoardFont();
        await loadDepartureBoardTimeFont();
        renderDepartureBoard();
        render();
    } catch (error) {
        console.error("発車標の起動に失敗しました:", error);
    } finally {
        delete simulator.dataset.loadingDepartureBoard;
    }
    for (const item of Object.keys(departureBoardCategoryPaths)) {
        try {
            await loadDepartureBoardCategory(item);
        } catch (error) {
            console.error(`${item}: 読み込み失敗`, error);
            departureBoardCatalog[item] = [];
        }
    }
    departureBoardCatalogReady = true;
    updateDepartureBoardStationSelectAvailability();

    renderDepartureBoardItemButtons();
    renderDepartureBoardOptionGroups();
    renderDepartureBoard();
    renderDepartureBoardLayoutGrid();
    renderDepartureBoardDisplayControls();
    scheduleDepartureBoardAutoLanguage();
}

function cloneDepartureBoardPlacedItem(placed, x = placed.x, y = placed.y) {
    return {
        ...placed,
        x,
        y,
        data: placed.data ? JSON.parse(JSON.stringify(placed.data)) : null,
        time: placed.time ? { ...placed.time } : null
    };
}

function updateDepartureBoardClipboardControls() {
    const controls = document.getElementById("departureBoardItemClipboardControls");
    const copyButton = document.getElementById("departureBoardItemCopyButton");
    const pasteButton = document.getElementById("departureBoardItemPasteButton");
    if (!controls || !copyButton || !pasteButton) return;
    const hasSelected = Boolean(departureBoardSelectedPlacedItem);
    const hasCopied = Boolean(departureBoardCopiedPlacedItem);
    controls.hidden = !hasSelected && !hasCopied;
    copyButton.hidden = !hasSelected;
    pasteButton.hidden = !hasCopied;
    pasteButton.textContent = departureBoardIsPastingPlacedItem ? "項目の貼り付けを中止" : "項目を貼り付け";
}

function initializeDepartureBoardClipboardControls() {
    const copyButton = document.getElementById("departureBoardItemCopyButton");
    const pasteButton = document.getElementById("departureBoardItemPasteButton");
    if (!copyButton || !pasteButton) return;
    copyButton.addEventListener("click", () => {
        if (!departureBoardSelectedPlacedItem) return;
        departureBoardCopiedPlacedItem = cloneDepartureBoardPlacedItem(departureBoardSelectedPlacedItem);
        departureBoardIsPastingPlacedItem = false;
        document.getElementById("departureBoardLayoutPosition").textContent = "項目をコピーしました。「項目を貼り付け」ボタンで貼り付け先を選択できます。";
        updateDepartureBoardClipboardControls();
    });
    pasteButton.addEventListener("click", () => {
        if (!departureBoardCopiedPlacedItem) return;
        if (departureBoardIsPastingPlacedItem) {
            departureBoardIsPastingPlacedItem = false;
            document.getElementById("departureBoardLayoutPosition").textContent = "項目の貼り付けを中止しました。";
        } else {
            departureBoardIsPastingPlacedItem = true;
            departureBoardSelectedPlacedItem = null;
            departureBoardActivePlacementItem = null;
            document.getElementById("departureBoardLayoutPosition").textContent = "貼り付け先の空いているマスをクリックしてください。";
            renderDepartureBoardItems();
        }
        renderDepartureBoardLayoutGrid();
    });
    updateDepartureBoardClipboardControls();
}

initializeDepartureBoardClipboardControls();

function pasteDepartureBoardItemAt(x, y) {
    if (!departureBoardCopiedPlacedItem) {
        departureBoardIsPastingPlacedItem = false;
        return;
    }
    const pasted = cloneDepartureBoardPlacedItem(departureBoardCopiedPlacedItem, x, y);
    if (pasted.item === "approach") {
        pasted.x = 0;
    }
    const width = getDepartureBoardPlacedItemWidth(pasted);
    if (pasted.x < 0 || pasted.x + width > departureBoardFrameWidth) {
        showDepartureBoardError("貼り付ける項目が枠の右端からはみ出します。");
        return;
    }
    const overlaps = departureBoardPlacedItems.some(other => {
        const otherWidth = getDepartureBoardPlacedItemWidth(other);
        return other.y === pasted.y && pasted.x < other.x + otherWidth && pasted.x + width > other.x;
    });
    if (overlaps) {
        showDepartureBoardError("貼り付け先にほかの項目が配置されています。");
        return;
    }
    departureBoardPlacedItems.push(pasted);
    departureBoardSelectedPlacedItem = pasted;
    departureBoardActivePlacementItem = null;
    departureBoardIsPastingPlacedItem = false;
    clearDepartureBoardError();
    document.getElementById("departureBoardLayoutPosition").textContent = "項目を貼り付けました。";
    renderDepartureBoardLayoutGrid();
    renderDepartureBoardItems();
    renderDepartureBoard();
}

const departureBoardItems = [];
const departureBoardItemSettings = {};

const departureBoardItemNames = {
    type: "種別",
    destination: "行先",
    time: "時刻",
    line: "路線名",
    trainName: "列車名",
    trainNumber: "号数",
    platform: "のりば",
    door: "ドア数",
    cars: "両数",
    delay: "遅れ",
    next: "先発・後発",
    first: "始発",
    greenCar: "グリーン車",
    approach: "電車接近表示"
};

const departureBoardItemWidthRanges = {
    type: {
        min: 1,
        max: 3
    },
    destination: {
        min: 3,
        max: 6
    },
    time: {
        min: 2,
        max: 4
    },
    line: {
        min: 2,
        max: 4
    },
    trainName: {
        min: 3,
        max: 7
    },
    trainNumber: {
        min: 2,
        max: 2
    },
    platform: {
        min: 1,
        max: 1
    },
    door: {
        min: 2,
        max: 3
    },
    cars: {
        min: 2,
        max: 2
    },
    delay: {
        min: 3,
        max: 4
    },
    next: {
        min: 2,
        max: 4
    },
    first: {
        min: 1,
        max: 3
    },
    greenCar: {
        min: 1,
        max: 1
    },
    approach: {
        min: 8,
        max: 27
    }
};

const departureBoardItemDefaults = {
    type: {
        color: "#FF8000",
        backgroundColor: "#000000",
        blink: false
    },
    destination: {
        color: "#FF8000",
        backgroundColor: "#000000",
        blink: false
    },
    time: {
        color: "#00FF00",
        backgroundColor: "#000000",
        blink: false
    },
    line: {
        color: "#FF8000",
        backgroundColor: "#000000",
        blink: false
    },
    trainName: {
        color: "#FF0000",
        backgroundColor: "#000000",
        blink: false
    },
    trainNumber: {
        color: "#FF0000",
        backgroundColor: "#000000",
        blink: false
    },
    platform: {
        color: "#FF8000",
        backgroundColor: "#000000",
        blink: false
    },
    door: {
        color: "#00FF00",
        backgroundColor: "#000000",
        blink: false
    },
    cars: {
        color: "#00FF00",
        backgroundColor: "#000000",
        blink: false
    },
    delay: {
        color: "#FF0000",
        backgroundColor: "#000000",
        blink: false
    },
    next: {
        color: "#FF8000",
        backgroundColor: "#000000",
        blink: false
    },
    first: {
        color: "#FF0000",
        backgroundColor: "#000000",
        blink: false
    },
    greenCar: {
        color: "#00FF00",
        backgroundColor: "#000000",
        blink: false
    },
    approach: {
        color: "#FF0000",
        backgroundColor: "#000000",
        blink: true
    }
};

function getDepartureBoardItemWidth(item) {
    if (item === "approach") {
        return departureBoardFrameWidth;
    }
    return (
        Number(departureBoardItemSettings[item]?.widthUnits) || 1
    );
}

function getDepartureBoardPlacedItemWidth(
    placed,
    frameWidth = departureBoardFrameWidth
) {
    if (placed?.item === "approach") {
        return frameWidth;
    }
    const options = Array.isArray(placed?.itemOptions) && placed.itemOptions.length > 1
        ? placed.itemOptions
        : null;
    if (!options) return Number(placed?.widthUnits) || 1;
    return Math.max(
        ...options.map(option =>
            Number(placed?.itemWidths?.[option] ?? placed?.widthUnits) ||
            Number(departureBoardItemWidthRanges[option]?.min) ||
            1
        )
    );
}

function getDepartureBoardPlacedItemDisplayWidth(placed) {
    const item = placed?.currentItem ?? placed?.item;
    if (item === "approach") return departureBoardFrameWidth;
    return Number(placed?.itemWidths?.[item]) ||
        Number(placed?.widthUnits) ||
        1;
}

function getDepartureBoardItemWidthLabel(item) {
    if (item === "approach") {
        return "枠幅いっぱい";
    }
    return `${getDepartureBoardItemWidth(item)}マス`;
}

function addDepartureBoardItem(item) {
    if (departureBoardItems.includes(item)) return;
    const range = departureBoardItemWidthRanges[item] ?? {
        min: 1,
        max: 6
    };
    departureBoardItems.push(item);
    if (departureBoardItems.includes(item)) {
        document.getElementById("departureBoardSelectedItemsLabel").hidden = false;
    }
    const defaults = departureBoardItemDefaults[item] ?? {
        color: "#ffffff",
        backgroundColor: "#000000",
        blink: false
    };
    departureBoardItemSettings[item] = {
        widthUnits:
            item === "approach"
                ? departureBoardFrameWidth
                : range.min,
        ...defaults,
        language: "default",
    };
    clearDepartureBoardError();
    renderDepartureBoardItems();
    renderDepartureBoard();
    renderDepartureBoardOptionGroups();
}

function renderDepartureBoardItems() {
    const hasItems = departureBoardItems.length > 0;
    document.getElementById("departureBoardSelectedItemsLabel").hidden = !hasItems;
    const container = document.getElementById("departureBoardSelectedItems");
    container.innerHTML = "";

    departureBoardItems.forEach(item => {
        const settings = departureBoardItemSettings[item];
        const selectedPlacedItem =
            departureBoardSelectedPlacedItem?.item === item ||
            departureBoardSelectedPlacedItem?.itemOptions?.includes(item)
                ? departureBoardSelectedPlacedItem
                : null;

        const itemElement = document.createElement("div");
        itemElement.classList.add("departureBoardSelectedItem");

        const name = document.createElement("span");
        name.textContent = departureBoardItemNames[item];
        name.classList.add("departureBoardItemName");
        name.style.color = "#30383d";

        const settingsArea = document.createElement("div");
        settingsArea.classList.add("departureBoardItemSettings");

        const range = departureBoardItemWidthRanges[item] ?? {
            min: 1,
            max: 6
        };

        settings.widthUnits = Math.max(
            range.min,
            Math.min(range.max, settings.widthUnits)
        );

        const widthLabel = document.createElement("label");
        widthLabel.classList.add("departureBoardWidthLabel");
        widthLabel.append("マス数: ");

        const widthInput = document.createElement("input");
        widthInput.type = "range";
        widthInput.min = range.min;
        widthInput.max = range.max;
        widthInput.step = 1;

        const currentWidth =
            selectedPlacedItem?.itemWidths?.[item] ??
            selectedPlacedItem?.widthUnits ??
            settings.widthUnits;

        widthInput.value = currentWidth;
        widthInput.classList.add("departureBoardWidthInput");

        const widthOutput = document.createElement("output");
        widthOutput.textContent = `${currentWidth}マス`;

        widthLabel.appendChild(widthInput);
        widthLabel.appendChild(widthOutput);

        widthInput.addEventListener("input", () => {
            const newWidth = Number(widthInput.value);

            if (selectedPlacedItem) {
                const options = Array.isArray(selectedPlacedItem.itemOptions) && selectedPlacedItem.itemOptions.length > 1
                    ? selectedPlacedItem.itemOptions
                    : null;
                const oldWidth = Number(selectedPlacedItem.itemWidths?.[item] ?? selectedPlacedItem.widthUnits) || 1;
                const nextItemWidths = options
                    ? { ...(selectedPlacedItem.itemWidths ?? {}), [item]: newWidth }
                    : null;
                const nextReservedWidth = options
                    ? Math.max(...options.map(option => Number(nextItemWidths[option] ?? selectedPlacedItem.widthUnits) || 1))
                    : newWidth;

                if (selectedPlacedItem.x + nextReservedWidth > departureBoardFrameWidth) {
                    widthInput.value = oldWidth;
                    showDepartureBoardError("幅を広げると右端からはみ出します。");
                    return;
                }

                const overlaps = departureBoardPlacedItems.some(other => {
                    if (other === selectedPlacedItem) return false;
                    const otherWidth = getDepartureBoardPlacedItemWidth(other);

                    return (
                        other.y === selectedPlacedItem.y &&
                        selectedPlacedItem.x < other.x + otherWidth &&
                        selectedPlacedItem.x + nextReservedWidth > other.x
                    );
                });

                if (overlaps) {
                    widthInput.value = oldWidth;
                    showDepartureBoardError("幅を変更するとほかの項目と重なります。");
                    return;
                }

                if (options) selectedPlacedItem.itemWidths = nextItemWidths;
                selectedPlacedItem.widthUnits = nextReservedWidth;
            } else {
                settings.widthUnits = newWidth;

                if (departureBoardActivePlacementItem === item) {
                    const width = settings.widthUnits;

                    if (item === "time") {
                        const hourInput = document.querySelector(".departureBoardHourInput");
                        const minuteInput = document.querySelector(".departureBoardMinuteInput");
                        const timeText =
                            `${hourInput.value}:` +
                            `${String(minuteInput.value).padStart(2, "0")}`;

                        document.getElementById("departureBoardLayoutPosition").textContent =
                            `時刻「${timeText}」（${width}マス）を配置する枠をクリックしてください。`;
                    } else {
                        const selected = departureBoardSelectedData[item];

                        document.getElementById("departureBoardLayoutPosition").textContent =
                            `${departureBoardItemNames[item]}「${selected.name}」（${width}マス）を配置する枠をクリックしてください。`;
                    }
                }
            }

            widthOutput.textContent = `${newWidth}マス`;
            clearDepartureBoardError();
            renderDepartureBoardLayoutGrid();
            renderDepartureBoard();
        });

        const colorLabel = document.createElement("label");
        colorLabel.classList.add("departureBoardColorLabel");
        colorLabel.textContent = "文字色 ";

        const colorInput = document.createElement("input");
        colorInput.type = "color";
        colorInput.value = selectedPlacedItem?.color ?? settings.color ?? "#ffffff";
        colorInput.classList.add("departureBoardColorInput");
        colorLabel.appendChild(colorInput);

        colorInput.addEventListener("input", () => {
            if (selectedPlacedItem) {
                selectedPlacedItem.color = colorInput.value;
            } else {
                settings.color = colorInput.value;
            }

            renderDepartureBoardLayoutGrid();
            renderDepartureBoard();
        });

        const backgroundColorLabel = document.createElement("label");
        backgroundColorLabel.classList.add("departureBoardColorLabel");
        backgroundColorLabel.textContent = "背景色 ";

        const backgroundColorInput = document.createElement("input");
        backgroundColorInput.type = "color";
        backgroundColorInput.value =
            selectedPlacedItem?.backgroundColor ??
            settings.backgroundColor ??
            "#000000";
        backgroundColorInput.classList.add("departureBoardBackgroundColorInput");
        backgroundColorLabel.appendChild(backgroundColorInput);

        backgroundColorInput.addEventListener("input", () => {
            if (selectedPlacedItem) {
                selectedPlacedItem.backgroundColor = backgroundColorInput.value;
            } else {
                settings.backgroundColor = backgroundColorInput.value;
            }

            renderDepartureBoardLayoutGrid();
            renderDepartureBoard();
        });

        const languageLabel = document.createElement("label");
        languageLabel.classList.add("departureBoardLanguageLabel");
        languageLabel.textContent = "言語 ";

        const languageInput = document.createElement("select");
        languageInput.innerHTML = `
            <option value="default">表示枠のデフォルト</option>
            <option value="ja">日本語固定</option>
            <option value="en">英語固定</option>
            <option value="auto">自動切り替え</option>
        `;

        languageInput.value =
            selectedPlacedItem?.language ??
            settings.language ??
            "default";

        languageLabel.appendChild(languageInput);

        languageInput.addEventListener("change", () => {
            if (selectedPlacedItem) {
                selectedPlacedItem.language = languageInput.value;
            } else {
                settings.language = languageInput.value;
            }

            renderDepartureBoard();
            scheduleDepartureBoardAutoLanguage();
        });

        const blinkLabel = document.createElement("label");
        blinkLabel.classList.add("departureBoardBlinkLabel");

        const blinkInput = document.createElement("input");
        blinkInput.type = "checkbox";
        blinkInput.checked = Boolean(
            selectedPlacedItem?.blink ??
            settings.blink ??
            false
        );
        blinkLabel.appendChild(blinkInput);
        blinkLabel.append(" 点滅");
        blinkInput.addEventListener("change", () => {
            if (selectedPlacedItem) {
                selectedPlacedItem.blink = blinkInput.checked;
                if (selectedPlacedItem.blinkTimingMode === "custom") {
                    selectedPlacedItem.blinkCycleStart = Date.now();
                }
            } else {
                settings.blink = blinkInput.checked;
            }
            renderDepartureBoard();
        });
        const activeDisplay = getActiveDepartureBoardDisplay();
        normalizeDepartureBoardBlinkSettings(activeDisplay);
        const individualBlinkTimingLabel = document.createElement("label");
        individualBlinkTimingLabel.classList.add(
            "departureBoardIndividualBlinkTimingLabel"
        );

        const individualBlinkTimingInput = document.createElement("input");
        individualBlinkTimingInput.type = "checkbox";
        individualBlinkTimingInput.checked = Boolean(
            selectedPlacedItem?.blinkTimingMode === "custom"
        );
        individualBlinkTimingInput.disabled = !selectedPlacedItem || !blinkInput.checked;
        blinkInput.addEventListener("change", () => {
            if (blinkInput.checked === true && selectedPlacedItem) {
                individualBlinkTimingInput.disabled = false;
                individualBlinkTimingHint.hidden =
                    Boolean(selectedPlacedItem) &&
                    blinkInput.checked &&
                    !individualBlinkTimingInput.disabled;
            } else {
                individualBlinkTimingInput.disabled = true;
                individualBlinkTimingHint.hidden =
                    Boolean(selectedPlacedItem) &&
                    blinkInput.checked &&
                    !individualBlinkTimingInput.disabled;
            }
        });

        individualBlinkTimingLabel.appendChild(individualBlinkTimingInput);
        individualBlinkTimingLabel.append(" 点灯・無点灯時間を個別設定");

        const individualBlinkTimingHint = document.createElement("span");
        individualBlinkTimingHint.classList.add(
            "departureBoardIndividualBlinkTimingHint"
        );
        individualBlinkTimingHint.textContent =
            "配置済み項目を選択し、点滅にチェックすると点滅時間を設定できます。";
        individualBlinkTimingHint.hidden =
            Boolean(selectedPlacedItem) &&
            blinkInput.checked &&
            individualBlinkTimingInput.disabled === false;

        const individualBlinkTimingArea = document.createElement("div");
        individualBlinkTimingArea.classList.add(
            "departureBoardIndividualBlinkTimingArea"
        );
        individualBlinkTimingArea.hidden =
            !individualBlinkTimingInput.checked;

        const individualOnTimeLabel = document.createElement("label");
        individualOnTimeLabel.textContent = "点灯時間（秒） ";

        const individualOnTimeInput = document.createElement("input");
        individualOnTimeInput.type = "number";
        individualOnTimeInput.min = "0.01";
        individualOnTimeInput.max = "10";
        individualOnTimeInput.step = "0.01";
        individualOnTimeInput.value = normalizeDepartureBoardBlinkTime(
            selectedPlacedItem?.blinkOnTime,
            activeDisplay.blinkOnTime
        ).toFixed(2);
        individualOnTimeInput.disabled =
            !individualBlinkTimingInput.checked;

        individualOnTimeLabel.appendChild(individualOnTimeInput);

        const individualOffTimeLabel = document.createElement("label");
        individualOffTimeLabel.textContent = "無点灯時間（秒） ";

        const individualOffTimeInput = document.createElement("input");
        individualOffTimeInput.type = "number";
        individualOffTimeInput.min = "0.01";
        individualOffTimeInput.max = "10";
        individualOffTimeInput.step = "0.01";
        individualOffTimeInput.value = normalizeDepartureBoardBlinkTime(
            selectedPlacedItem?.blinkOffTime,
            activeDisplay.blinkOffTime
        ).toFixed(2);
        individualOffTimeInput.disabled =
            !individualBlinkTimingInput.checked;

        individualOffTimeLabel.appendChild(individualOffTimeInput);

        individualBlinkTimingArea.appendChild(individualOnTimeLabel);
        individualBlinkTimingArea.appendChild(individualOffTimeLabel);

        individualBlinkTimingInput.addEventListener("change", () => {
            if (!selectedPlacedItem) return;

            if (individualBlinkTimingInput.checked) {
                selectedPlacedItem.blinkTimingMode = "custom";
                selectedPlacedItem.blinkOnTime = normalizeDepartureBoardBlinkTime(
                    selectedPlacedItem.blinkOnTime,
                    activeDisplay.blinkOnTime
                );
                selectedPlacedItem.blinkOffTime = normalizeDepartureBoardBlinkTime(
                    selectedPlacedItem.blinkOffTime,
                    activeDisplay.blinkOffTime
                );
                selectedPlacedItem.blinkCycleStart = Date.now();

                individualOnTimeInput.value =
                    selectedPlacedItem.blinkOnTime.toFixed(2);
                individualOffTimeInput.value =
                    selectedPlacedItem.blinkOffTime.toFixed(2);
            } else {
                selectedPlacedItem.blinkTimingMode = "default";
                selectedPlacedItem.blinkOnTime = null;
                selectedPlacedItem.blinkOffTime = null;
                selectedPlacedItem.blinkCycleStart = null;
            }

            individualBlinkTimingArea.hidden =
                !individualBlinkTimingInput.checked;
            individualOnTimeInput.disabled =
                !individualBlinkTimingInput.checked;
            individualOffTimeInput.disabled =
                !individualBlinkTimingInput.checked;

            renderDepartureBoard();
        });

        const updateIndividualBlinkTiming = changed => {
            if (
                !selectedPlacedItem ||
                selectedPlacedItem.blinkTimingMode !== "custom"
            ) {
                return;
            }

            const input = changed === "on"
                ? individualOnTimeInput
                : individualOffTimeInput;

            const previousValue = changed === "on"
                ? selectedPlacedItem.blinkOnTime
                : selectedPlacedItem.blinkOffTime;

            const fallbackValue = changed === "on"
                ? activeDisplay.blinkOnTime
                : activeDisplay.blinkOffTime;

            const value = Number(input.value);
            const centiseconds = Math.round(value * 100);

            if (
                input.value.trim() === "" ||
                !Number.isFinite(value) ||
                Math.abs(value * 100 - centiseconds) > 0.001 ||
                centiseconds < 1 ||
                centiseconds > 1000
            ) {
                input.value = normalizeDepartureBoardBlinkTime(
                    previousValue,
                    fallbackValue
                ).toFixed(2);
                return;
            }

            if (changed === "on") {
                selectedPlacedItem.blinkOnTime = centiseconds / 100;
            } else {
                selectedPlacedItem.blinkOffTime = centiseconds / 100;
            }

            selectedPlacedItem.blinkCycleStart = Date.now();
            renderDepartureBoard();
        };

        individualOnTimeInput.addEventListener("change", () => {
            updateIndividualBlinkTiming("on");
        });

        individualOffTimeInput.addEventListener("change", () => {
            updateIndividualBlinkTiming("off");
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "×";
        deleteButton.classList.add("departureBoardDeleteButton");

        deleteButton.addEventListener("mouseenter", () => {
            tooltip.classList.add("show");
        });

        deleteButton.addEventListener("mouseleave", () => {
            tooltip.classList.remove("show");
        });

        const tooltip = document.createElement("span");
        tooltip.textContent = `${departureBoardItemNames[item]}を削除する`;
        tooltip.classList.add("departureBoardTooltip");
        deleteButton.appendChild(tooltip);
        deleteButton.dataset.tooltip =
            `${departureBoardItemNames[item]}を削除する`;

        deleteButton.addEventListener("click", () => {
            if (departureBoardItems.length > 0) {
                document.getElementById("departureBoardSelectedItemsLabel").hidden = false;
            } else {
                document.getElementById("departureBoardSelectedItemsLabel").hidden = true;
            }

            removeDepartureBoardItem(item);
        });

        itemElement.draggable = true;
        itemElement.dataset.item = item;
        itemElement.appendChild(name);
        itemElement.appendChild(settingsArea);

        if (item !== "approach") {
            settingsArea.appendChild(widthLabel);
        }

        settingsArea.appendChild(colorLabel);
        settingsArea.appendChild(backgroundColorLabel);
        settingsArea.appendChild(languageLabel);
        settingsArea.appendChild(blinkLabel);
        settingsArea.appendChild(individualBlinkTimingLabel);
        settingsArea.appendChild(individualBlinkTimingHint);
        settingsArea.appendChild(individualBlinkTimingArea);

        itemElement.appendChild(deleteButton);
        container.appendChild(itemElement);
    });
}

function removeDepartureBoardItem(item) {
    const index = departureBoardItems.indexOf(item);
    if (index === -1) return;
    departureBoardItems.splice(index, 1);
    delete departureBoardSelectedData[item];
    renderDepartureBoardItems();
    renderDepartureBoardOptionGroups();
    renderDepartureBoard();
}

let draggedDepartureBoardItem = null;

const selectedItems = document.getElementById(
    "departureBoardSelectedItems"
);

selectedItems.addEventListener("pointerdown", event => {
    const control = event.target.closest(
        "input, textarea, select, button, label"
    );
    if (!control) return;
    const item = control.closest(".departureBoardSelectedItem");
    if (!item) return;
    item.draggable = false;
    item.dataset.dragDisabled = "true";
});

function restoreDepartureBoardDragging() {
    selectedItems.querySelectorAll(
        '.departureBoardSelectedItem[data-drag-disabled="true"]'
    ).forEach(item => {
        item.draggable = true;
        delete item.dataset.dragDisabled;
    });
}

document.addEventListener("pointerup", restoreDepartureBoardDragging);
document.addEventListener("pointercancel", restoreDepartureBoardDragging);

selectedItems.addEventListener("dragstart", event => {
    const item = event.target.closest(".departureBoardSelectedItem");
    if (!item) return;
    if (item.dataset.dragDisabled === "true") {
        event.preventDefault();
        return;
    }
    draggedDepartureBoardItem = item.dataset.item;
    item.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", draggedDepartureBoardItem);
});

selectedItems.addEventListener("dragover", event => {
    event.preventDefault();

    const target = event.target.closest(".departureBoardSelectedItem");

    selectedItems.querySelectorAll(".drag-over").forEach(item => {
        item.classList.remove("drag-over");
    });

    if (
        !target ||
        target.dataset.item === draggedDepartureBoardItem
    ) {
        return;
    }

    target.classList.add("drag-over");

    event.dataTransfer.dropEffect = "move";
});

selectedItems.addEventListener("drop", event => {
    event.preventDefault();

    const target = event.target.closest(".departureBoardSelectedItem");

    if (!target || !draggedDepartureBoardItem) return;

    const fromIndex = departureBoardItems.indexOf(
        draggedDepartureBoardItem
    );

    const toIndex = departureBoardItems.indexOf(
        target.dataset.item
    );

    if (fromIndex === -1 || toIndex === -1) return;

    const [item] = departureBoardItems.splice(fromIndex, 1);

    departureBoardItems.splice(toIndex, 0, item);

    renderDepartureBoardItems();

    draggedDepartureBoardItem = null;
});

selectedItems.addEventListener("dragend", () => {
    selectedItems.querySelectorAll(
        ".is-dragging, .drag-over"
    ).forEach(item => {
        item.classList.remove("is-dragging", "drag-over");
    });

    draggedDepartureBoardItem = null;
});

function showDepartureBoardError(message) {
    const error = document.getElementById("departureBoardError");
    error.textContent = message;
    error.hidden = false;
}

function showFrameSizeError(message) {
    const error = document.getElementById("departureBoardFrameSizeError");
    error.textContent = message;
    error.hidden = false;
}

function clearDepartureBoardError() {
    const error = document.getElementById("departureBoardError");
    error.textContent = "";
    error.hidden = true;
    const error2 = document.getElementById("departureBoardFrameSizeError");
    error2.textContent = "";
    error2.hidden = true;
}

function getDepartureBoardTotalWidth(excludeItem = null) {
    return departureBoardItems.reduce((total, item) => {
        if (item === excludeItem) return total;
        return total + departureBoardItemSettings[item].widthUnits;
    }, 0);
}

async function loadDepartureBoardFont() {
    try {
        const response = await fetch("fonts/font_E233.json");
        if (!response.ok) {
            throw new Error("フォントファイルを読み込めませんでした");
        }
        departureBoardFontData = await response.json();
    } catch (error) {
        console.error("発車標フォントの読み込みに失敗:", error);
    }
}

function departureBoardTextToMatrix16(char) {
    const data = departureBoardFontData[char];
    if (!data) {
        return Array.from({ length: 16 }, () =>
            Array(16).fill(false)
        );
    }
    const matrix = [];
    for (let y = 0; y < 16; y++) {
        matrix.push(
            data
                .slice(y * 16, y * 16 + 16)
                .map(value => value === 1)
        );
    }
    return matrix;
}

function drawDepartureBoardText(text, startX, startY, color) {
    const canvas = document.getElementById("led");
    const ctx = canvas.getContext("2d");
    radius = 2.5;
    pitch = 6;

    for (let charIndex = 0; charIndex < text.length; charIndex++) {
        const charMatrix = departureBoardTextToMatrix16(text[charIndex]);

        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
                if (!charMatrix[y][x]) continue;
                drawLEDCircle(
                    ctx,
                    startX + charIndex * 16 + x,
                    startY + y,
                    color,
                    false
                );
            }
        }
    }
}

function drawDepartureBoardRow(rowData, startY) {
    let x = 0;
    for (const item of departureBoardItems) {
        const settings = departureBoardItemSettings[item];
        const text = rowData[item];
        if (!text) {
            x += settings.widthUnits * 16;
            continue;
        }
        const width = settings.widthUnits * 16;
        const color = {
            r: parseInt(settings.color.slice(1, 3), 16),
            g: parseInt(settings.color.slice(3, 5), 16),
            b: parseInt(settings.color.slice(5, 7), 16)
        };
        const ctx = document.getElementById("led").getContext("2d");
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, startY, width, 16);
        ctx.clip();
        drawDepartureBoardText(text, x, startY, color);
        ctx.restore();
        x += width;
    }
}

function departureBoardDataToMatrix(data) {
    const matrix = [];
    for (let y = 0; y < 16; y++) {
        matrix.push(
            data.slice(y * 16, y * 16 + 16)
                .map(value => value === 1)
        );
    }
    return matrix;
}

async function loadDepartureBoardCategory(item) {
    const path = departureBoardCategoryPaths[item];
    if (!path) return;
    const response = await fetch(path);
    if (!response.ok) {
        throw new Error(`${path} の読み込みに失敗しました`);
    }
    const json = await response.json();
    const category = Array.isArray(json.categories)
        ? json.categories[0]
        : json;
    const entries = Array.isArray(category)
        ? category
        : category?.items;
    if (!Array.isArray(entries)) {
        throw new Error(`${path} に候補一覧がありません`);
    }
    departureBoardCatalog[item] = entries;
}

function renderDepartureBoardItemButtons() {
    const container = document.getElementById(
        "departureBoardItemButtons"
    );
    container.innerHTML = "";
    for (const item of Object.keys(departureBoardCategoryPaths)) {
        const button = document.createElement("button");
        button.textContent = departureBoardItemNames[item];
        button.dataset.item = item;
        container.appendChild(button);
    }
}

document.getElementById("departureBoardItemButtons").addEventListener("click", event => {
    const button = event.target.closest("button[data-item]");
    if (!button) return;

    addDepartureBoardItem(button.dataset.item);
});

function renderDepartureBoardOptionGroups() {
    const container = document.getElementById("departureBoardOptionGroups");
    container.innerHTML = "";
    for (const item of departureBoardItems) {
        const data = departureBoardCatalog[item] ?? [];
        const optionGroup = document.createElement("div");
        optionGroup.className = "optionGroup";
        const header = document.createElement("div");
        header.className = "groupHeader";
        header.textContent = "▸ " + departureBoardItemNames[item];
        const groupContainer = document.createElement("div");
        groupContainer.className = "groupButtons";
        groupContainer.hidden = true;
        header.addEventListener("click", () => {
            groupContainer.hidden = !groupContainer.hidden;
            header.textContent = (groupContainer.hidden ? "▸ " : "▾ ") + departureBoardItemNames[item];
        });
        optionGroup.appendChild(header);
        optionGroup.appendChild(groupContainer);
        if (item === "time") {
            const timeSettings = document.createElement("div");
            timeSettings.className = "departureBoardTimeSettings";
            const timeLabel = document.createElement("label");
            timeLabel.textContent = "時間設定:";
            const hourInput = document.createElement("input");
            hourInput.type = "number";
            hourInput.min = "0";
            hourInput.max = "23";
            hourInput.step = "1";
            hourInput.value = "12";
            hourInput.className = "departureBoardHourInput";
            timeLabel.appendChild(hourInput);
            const colon = document.createElement("span");
            colon.textContent = ":";
            const minuteInput = document.createElement("input");
            minuteInput.type = "number";
            minuteInput.min = "0";
            minuteInput.max = "59";
            minuteInput.step = "1";
            minuteInput.value = "34";
            minuteInput.className = "departureBoardMinuteInput";
            timeSettings.appendChild(timeLabel);
            timeSettings.appendChild(colon);
            timeSettings.appendChild(minuteInput);
            const placeButton = document.createElement("button");
            placeButton.type = "button";
            placeButton.textContent = "この時刻で配置する";
            placeButton.className = "departureBoardTimePlaceButton";
            placeButton.addEventListener("click", () => {
                const wasActive = departureBoardActivePlacementItem === item;
                document.querySelectorAll("#departureBoardOptionGroups button").forEach(button => button.classList.remove("selected"));
                departureBoardSelectedPlacedItem = null;
                if (wasActive) {
                    departureBoardActivePlacementItem = null;
                    document.getElementById("departureBoardLayoutPosition").textContent = "項目の選択を解除しました。";
                } else {
                    departureBoardActivePlacementItem = item;
                    placeButton.classList.add("selected");
                    updateTimePlacementText();
                }
                clearDepartureBoardError();
            });
            const timeSettingsError = document.createElement("p");
            timeSettingsError.className = "departureBoardTimeError";
            timeSettingsError.hidden = true;
            timeSettingsError.setAttribute("role", "alert");
            function validateTime() {
                const hour = hourInput.valueAsNumber;
                const minute = minuteInput.valueAsNumber;
                if ((!Number.isInteger(hour) || hour < 0 || hour > 23) && (!Number.isInteger(minute) || minute < 0 || minute > 59)) {
                    timeSettingsError.textContent = "時は0〜23、分は0～59の整数でそれぞれ入力してください。";
                    timeSettingsError.hidden = false;
                } else if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
                    timeSettingsError.textContent = "時は0〜23の整数で入力してください。";
                    timeSettingsError.hidden = false;
                } else if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
                    timeSettingsError.textContent = "分は0〜59の整数で入力してください。";
                    timeSettingsError.hidden = false;
                } else {
                    const targetClock = departureBoardSelectedPlacedItem?.item === "time" ? departureBoardSelectedPlacedItem : null;
                    if (targetClock) {
                        targetClock.time = { hour, minute };
                    } else {
                        departureBoardTime = { hour, minute };
                    }
                    timeSettingsError.hidden = true;
                    renderDepartureBoardLayoutGrid();
                    renderDepartureBoard();
                }
            }
            hourInput.addEventListener("input", () => {
                validateTime();
                if (departureBoardActivePlacementItem === "time") updateTimePlacementText();
            });
            minuteInput.addEventListener("input", () => {
                validateTime();
                if (departureBoardActivePlacementItem === "time") updateTimePlacementText();
            });
            groupContainer.appendChild(timeSettings);
            groupContainer.appendChild(timeSettingsError);
            groupContainer.appendChild(placeButton);
        } else {
            if (data.length === 0) {
                const message = document.createElement("p");
                message.textContent = "候補データがありません";
                groupContainer.appendChild(message);
            } else {
                data.forEach(entry => {
                    const button = document.createElement("button");
                    button.textContent = entry.name;
                    button.dataset.item = item;
                    button.dataset.id = entry.id;
                    button.addEventListener("click", () => {
                        const wasActive = departureBoardActivePlacementItem === item && departureBoardSelectedData[item]?.id === entry.id;
                        document.querySelectorAll("#departureBoardOptionGroups button").forEach(option => option.classList.remove("selected"));
                        departureBoardSelectedPlacedItem = null;
                        if (wasActive) {
                            departureBoardActivePlacementItem = null;
                            document.getElementById("departureBoardLayoutPosition").textContent = "項目の選択を解除しました。";
                            return;
                        }
                        departureBoardSelectedData[item] = entry;
                        departureBoardActivePlacementItem = item;
                        button.classList.add("selected");
                        const widthText = getDepartureBoardItemWidthLabel(item);
                        document.getElementById("departureBoardLayoutPosition").textContent = `${departureBoardItemNames[item]}「${entry.name}」（${widthText}）を配置する枠をクリックしてください。`;
                        renderDepartureBoardItems();
                        render();
                        clearDepartureBoardError();
                    });
                    groupContainer.appendChild(button);
                });
            }
        }
        container.appendChild(optionGroup);
    }
}

function updateTimePlacementText() {
    const hourInput = document.querySelector(
        ".departureBoardHourInput"
    );
    const minuteInput = document.querySelector(
        ".departureBoardMinuteInput"
    );
    const timeText =
        `${hourInput.value}:` +
        `${String(minuteInput.value).padStart(2, "0")}`;
    const width =
        departureBoardItemSettings["time"].widthUnits;
    document.getElementById(
        "departureBoardLayoutPosition"
    ).textContent =
        `時刻「${timeText}」（${width}マス）を配置する枠をクリックしてください。`;
}

function renderDepartureBoard() {
    if (departureBoardLayoutMode === "station" && !departureBoardLoadedStationId) {
        const canvas = document.getElementById("led");
        const context = canvas?.getContext("2d");
        if (canvas && context) {
            context.clearRect(0, 0, canvas.width, canvas.height);
        }
        return;
    }

    const matrixWidth = departureBoardFrameWidth * 16;
    const matrixHeight = departureBoardFrameHeight * 16;
    const matrix = Array.from({ length: matrixHeight }, () =>
        Array.from({ length: matrixWidth }, () => ({
            r: 0,
            g: 0,
            b: 0
        }))
    );
    for (const placed of departureBoardPlacedItems) {
        if (placed.overlayActive === false) continue;
        const item = placed.currentItem ?? placed.item;
        const isApproach = item === "approach";
        const units = getDepartureBoardPlacedItemDisplayWidth(placed);
        const fieldWidth = units * 16;
        const bitmapUnits = isApproach ? 8 : units;
        const offsetX = placed.x * 16;
        const offsetY = placed.y * 16;
        const selected = placed.data;
        const itemLanguage =
            getDepartureBoardPlacedItemLanguage(placed);
        const bitmap =
            selected?.variants?.[itemLanguage]?.[String(bitmapUnits)] ??
            selected?.variants?.ja?.[String(bitmapUnits)] ??
            selected?.variants?.en?.[String(bitmapUnits)];
        const match = /^#([0-9a-f]{6})$/i.exec(
            placed.color || "#ffffff"
        );
        const color = match
            ? {
                r: parseInt(match[1].slice(0, 2), 16),
                g: parseInt(match[1].slice(2, 4), 16),
                b: parseInt(match[1].slice(4, 6), 16)
            }
            : { r: 255, g: 255, b: 255 };
        const backgroundMatch = /^#([0-9a-f]{6})$/i.exec(
            placed.backgroundColor || "#000000"
        );
        const backgroundColor = backgroundMatch
            ? {
                r: parseInt(backgroundMatch[1].slice(0, 2), 16),
                g: parseInt(backgroundMatch[1].slice(2, 4), 16),
                b: parseInt(backgroundMatch[1].slice(4, 6), 16)
            }
            : { r: 0, g: 0, b: 0 };
        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < fieldWidth; x++) {
                const ledX = offsetX + x;
                const ledY = offsetY + y;
                if (
                    ledX >= 0 && ledX < matrixWidth &&
                    ledY >= 0 && ledY < matrixHeight
                ) {
                    if (isApproach && x >= 128) {
                        matrix[ledY][ledX] = {
                            r: 0,
                            g: 0,
                            b: 0
                        };
                    } else {
                        matrix[ledY][ledX] = { ...backgroundColor };
                    }
                }
            }
        }
        if (
            isApproach &&
            departureBoardLayoutMode === "station" &&
            !departureBoardApproachActive
        ) {
            continue;
        }
        if (
            placed.blink &&
            !isDepartureBoardBlinkOn(placed)
        ) {
            continue;
        }
        if (item === "time") {
            if (placed.time) {
                drawDepartureBoardTime(matrix, placed, color);
            }
            continue;
        }
        if (
            bitmap?.encoding === "1bit" &&
            Array.isArray(bitmap.data)
        ) {
            const imageWidthLimit = isApproach
                ? 128
                : fieldWidth;

            const imageWidth = Math.min(
                Number(bitmap.width) || imageWidthLimit,
                imageWidthLimit,
                fieldWidth
            );
            const imageHeight = Math.min(
                Number(bitmap.height) || 16,
                16
            );
            for (let y = 0; y < imageHeight; y++) {
                const row = bitmap.data[y];
                if (typeof row !== "string") continue;
                for (let x = 0; x < imageWidth; x++) {
                    if (row[x] !== "1") continue;
                    const ledX = offsetX + x;
                    const ledY = offsetY + y;
                    if (
                        ledX >= 0 &&
                        ledX < matrixWidth &&
                        ledY >= 0 &&
                        ledY < matrixHeight
                    ) {
                        matrix[ledY][ledX] = { ...color };
                    }
                }
            }
        }
    }
    currentMatrix = matrix;
    drawDepartureBoardMatrix(matrix);
    scheduleDepartureBoardBlink();
}

function drawDepartureBoardMatrix(matrix) {
    targetCtx = ctx;
    targetCtx.fillStyle = "black";
    targetCtx.fillRect(0, 0, sizeLed.width, sizeLed.height);
    for (let y = 0; y < departureBoardFrameHeight * 16; y++) {
        for (let x = 0; x < departureBoardFrameWidth * 16; x++) {
            const p = matrix[y][x];
            drawLEDCircle(targetCtx, x, y, {
                r: p?.r ?? 0,
                g: p?.g ?? 0,
                b: p?.b ?? 0
            });
        }
    }
}

function renderDepartureBoardLayoutGrid() {
    const container = document.getElementById("departureBoardLayoutGrid");
    container.style.gridTemplateColumns = `repeat(${departureBoardFrameWidth}, 80px)`;
    container.style.gridTemplateRows = `repeat(${departureBoardFrameHeight}, 80px)`;
    container.innerHTML = "";
    for (let y = 0; y < departureBoardFrameHeight; y++) {
        let x = 0;
        while (x < departureBoardFrameWidth) {
            const placed = departureBoardPlacedItems.find(item => item.overlayActive !== false && item.x === x && item.y === y);
            if (placed) {
                const width = getDepartureBoardPlacedItemWidth(placed);
                const selected = placed.data;
                const block = document.createElement("div");
                block.style.color = placed.color || "#ffffff";
                const background = placed.backgroundColor || "#000000";
                block.style.backgroundColor = background;
                block.style.borderColor = getDepartureBoardBorderColor(background);
                block.classList.add("departureBoardLayoutPlacedItem");
                if (placed === departureBoardSelectedPlacedItem) {
                    block.classList.add("is-selected");
                    block.style.backgroundColor = adjustColorBrightness(background, 20);
                }
                block.style.gridColumn = `${x + 1} / span ${width}`;
                block.style.gridRow = String(y + 1);
                const label = document.createElement("span");
                label.classList.add("departureBoardLayoutPlacedItemLabel");
                const optionLabel = placed.itemOptions?.length > 1
                    ? `自動：${placed.itemOptions.map(option => departureBoardItemNames[option]).join(" → ")}`
                    : departureBoardItemNames[placed.item];
                const activeItem = placed.currentItem ?? placed.item;
                const displayName = activeItem === "time"
                    ? `${placed.time?.hour ?? 12}:${String(placed.time?.minute ?? 34).padStart(2, "0")}`
                    : selected?.name ?? "";
                const widthDetails = placed.itemOptions?.length > 1
                    ? ` / ${placed.itemOptions.map(option => `${departureBoardItemNames[option]}${placed.itemWidths?.[option] ?? placed.widthUnits}マス`).join('・')}`
                    : "";
                label.textContent = placed.itemOptions?.length > 1
                    ? `${optionLabel}（現在：${departureBoardItemNames[activeItem]}${widthDetails}） ${displayName}`
                    : `${optionLabel}：${displayName}`;
                block.appendChild(label);
                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.textContent = "×";
                deleteButton.classList.add("departureBoardLayoutPlacedItemDelete");
                deleteButton.title = "配置を削除";
                deleteButton.addEventListener("click", event => {
                    event.stopPropagation();
                    const index = departureBoardPlacedItems.indexOf(placed);
                    if (index !== -1) departureBoardPlacedItems.splice(index, 1);
                    if (departureBoardSelectedPlacedItem === placed) {
                        departureBoardSelectedPlacedItem = null;
                    }
                    clearDepartureBoardError();
                    document.getElementById("departureBoardLayoutPosition").textContent = "配置を削除しました。";
                    renderDepartureBoardItems();
                    renderDepartureBoard();
                    renderDepartureBoardLayoutGrid();
                });
                block.appendChild(deleteButton);
                block.addEventListener("click", () => {
                    departureBoardIsPastingPlacedItem = false;
                    if (departureBoardSelectedPlacedItem === placed) {
                        departureBoardSelectedPlacedItem = null;
                        document.getElementById("departureBoardLayoutPosition").textContent = "移動選択を解除しました。";
                    } else {
                        departureBoardSelectedPlacedItem = placed;
                        departureBoardActivePlacementItem = null;
                        document.getElementById("departureBoardError").hidden = true;
                        const activeItem = placed.currentItem ?? placed.item;
                        const widthText = placed.itemOptions?.length > 1
                            ? `${placed.itemOptions.map(option => `${departureBoardItemNames[option]}${placed.itemWidths?.[option] ?? placed.widthUnits}マス`).join('・')}（配置幅${getDepartureBoardPlacedItemWidth(placed)}マス）`
                            : getDepartureBoardItemWidthLabel(placed.item);
                        const displayName = activeItem === "time"
                            ? `時刻「${placed.time?.hour ?? 12}:${String(placed.time?.minute ?? 34).padStart(2, "0")}」`
                            : `「${placed.data?.name ?? ""}」`;
                        const itemLabel = placed.itemOptions?.length > 1
                            ? `自動選択（${placed.itemOptions.map(option => departureBoardItemNames[option]).join(" → ")}）・現在は${departureBoardItemNames[activeItem]}`
                            : departureBoardItemNames[placed.item];
                        document.getElementById("departureBoardLayoutPosition").textContent =
                            `${itemLabel}${displayName}（${widthText}）を選択中。移動先をクリックして移動するか、コピー・貼り付けを使用できます。`;
                    }
                    renderDepartureBoardItems();
                    renderDepartureBoard();
                    renderDepartureBoardLayoutGrid();
                    updateDepartureBoardTimeInputs();
                });
                container.appendChild(block);
                x += width;
                continue;
            }
            const cell = document.createElement("button");
            cell.type = "button";
            cell.classList.add("departureBoardLayoutCell");
            cell.dataset.x = x;
            cell.dataset.y = y;
            cell.style.gridColumn = String(x + 1);
            cell.style.gridRow = String(y + 1);
            cell.title = `${x + 1}列目・${y + 1}段目`;
            cell.addEventListener("click", () => {
                const cellX = Number(cell.dataset.x);
                const cellY = Number(cell.dataset.y);
                if (departureBoardIsPastingPlacedItem) {
                    pasteDepartureBoardItemAt(cellX, cellY);
                } else if (departureBoardSelectedPlacedItem) {
                    moveDepartureBoardItemAt(cellX, cellY);
                } else {
                    placeDepartureBoardItemAt(cellX, cellY);
                }
            });
            container.appendChild(cell);
            x++;
        }
    }
    updateDepartureBoardClipboardControls();
}

function adjustColorBrightness(color, amount = 20) {
    const hex = color.replace("#", "");
    const r = Math.min(255, parseInt(hex.substring(0, 2), 16) + amount);
    const g = Math.min(255, parseInt(hex.substring(2, 4), 16) + amount);
    const b = Math.min(255, parseInt(hex.substring(4, 6), 16) + amount);
    return `rgb(${r}, ${g}, ${b})`;
}

function getDepartureBoardBorderColor(background) {
    const hex = background.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const brightness =
        (r * 299 + g * 587 + b * 114) / 1000;
    return brightness >= 128 ? "#777777" : "#aaaaaa";
}

function placeDepartureBoardItemAt(x, y) {
    const item = departureBoardActivePlacementItem;
    const position = document.getElementById(
        "departureBoardLayoutPosition"
    );
    if (!item) {
        position.textContent =
            "先に項目と内容を選択してください。";
        return;
    }
    const isTime = item === "time";
    const isApproach = item === "approach";
    const selected = isTime
        ? null
        : departureBoardSelectedData[item];
    const settings = departureBoardItemSettings[item];
    if (!isTime && !selected) {
        position.textContent =
            "項目の内容を選択してください。";
        return;
    }
    if (isApproach) {
        x = 0;
    }
    const width = isApproach
        ? departureBoardFrameWidth
        : Number(settings?.widthUnits) || 1;
    if (x + width > departureBoardFrameWidth) {
        showDepartureBoardError(
            "配置する項目が右端からはみ出します。"
        );
        return;
    }
    const overlaps = departureBoardPlacedItems.some(placed => {
        const otherWidth =
            getDepartureBoardPlacedItemWidth(placed);
        return (
            placed.y === y &&
            x < placed.x + otherWidth &&
            x + width > placed.x
        );
    });
    if (overlaps) {
        showDepartureBoardError(
            "ほかの項目と配置位置が重なっています。"
        );
        return;
    }
    const placed = {
        item: item,
        x: x,
        y: y,
        data: selected,
        widthUnits: width,
        color: settings?.color || "#ffffff",
        backgroundColor: settings?.backgroundColor || "#000000",
        language: settings?.language || "default",
        time: isTime ? { ...departureBoardTime } : null,
        blink: settings?.blink ?? false,
        blinkTimingMode: "default",
        blinkOnTime: null,
        blinkOffTime: null,
        blinkCycleStart: null
    };
    departureBoardPlacedItems.push(placed);
    clearDepartureBoardError();
    const widthText = isApproach
        ? "枠幅いっぱい"
        : `${width}マス`;
    if (isTime) {
        const timeText =
            `${placed.time.hour}:` +
            `${String(placed.time.minute).padStart(2, "0")}`;

        position.textContent =
            `時刻「${timeText}」（${widthText}）を配置しました。`;
    } else {
        position.textContent =
            `${departureBoardItemNames[item]}「${selected.name}」（${widthText}）を配置しました。`;
    }

    renderDepartureBoardLayoutGrid();
    renderDepartureBoard();
}

function moveDepartureBoardItemAt(x, y) {
    const placed = departureBoardSelectedPlacedItem;
    if (!placed) return;
    if (placed.item === "approach") {
        x = 0;
    }
    const width = getDepartureBoardPlacedItemWidth(placed);
    if (x + width > departureBoardFrameWidth) {
        showDepartureBoardError(
            "移動先が右端からはみ出します。"
        );
        return;
    }
    const overlaps = departureBoardPlacedItems.some(other => {
        if (other === placed) return false;
        const otherWidth =
            getDepartureBoardPlacedItemWidth(other);
        return (
            other.y === y &&
            x < other.x + otherWidth &&
            x + width > other.x
        );
    });
    if (overlaps) {
        showDepartureBoardError(
            "移動先にほかの項目が配置されています。"
        );
        return;
    }
    placed.x = x;
    placed.y = y;
    placed.widthUnits = width;
    departureBoardSelectedPlacedItem = null;
    clearDepartureBoardError();
    document.getElementById(
        "departureBoardLayoutPosition"
    ).textContent = "項目を移動しました。";
    renderDepartureBoardLayoutGrid();
    renderDepartureBoardItems();
    renderDepartureBoard();
}

function drawDepartureBoardTimeGlyph(
    matrix,
    glyph,
    x,
    y,
    color,
    fallbackWidth
) {
    const width = Number(glyph?.width) || fallbackWidth;
    if (!Array.isArray(glyph?.rows)) {
        return width;
    }
    for (let py = 0; py < 16; py++) {
        const row = glyph.rows[py];
        if (typeof row !== "string") continue;
        for (let px = 0; px < width; px++) {
            if (row[px] !== "1") continue;
            const ledX = x + px;
            const ledY = y + py;
            if (
                ledX >= 0 &&
                ledX < departureBoardFrameWidth * 16 &&
                ledY >= 0 &&
                ledY < departureBoardFrameHeight * 16
            ) {
                matrix[ledY][ledX] = { ...color };
            }
        }
    }
    return width;
}


function drawDepartureBoardTime(matrix, placed, color) {
    const font = departureBoardTimeFont;
    if (!font || !placed) return;
    const units = Number(placed.widthUnits) || 1;
    const time = placed.time ?? departureBoardTime;
    const hour = Number(time.hour);
    const minuteNumber = Number(time.minute);
    if (
        !Number.isInteger(hour) ||
        hour < 0 ||
        hour > 23 ||
        !Number.isInteger(minuteNumber) ||
        minuteNumber < 0 ||
        minuteNumber > 59
    ) {
        return;
    }
    const minute = String(minuteNumber).padStart(2, "0");
    const offsetX = placed.x * 16;
    const offsetY = placed.y * 16;
    if (units === 2) {
        const characters = font["2"]?.characters;
        if (!characters) return;
        let x = offsetX;
        x += 1;
        if (hour < 10) {
            x += 7;
        }
        const text = String(hour) + ":" + minute;
        for (const char of text) {
            const glyph = characters[char];
            const fallbackWidth = char === ":" ? 3 : 7;
            x += drawDepartureBoardTimeGlyph(
                matrix,
                glyph,
                x,
                offsetY,
                color,
                fallbackWidth
            );
        }
        return;
    }
    if (units === 3 || units === 4) {
        const timeFont = font[String(units)];
        if (!timeFont) return;
        const glyphWidth = units === 3 ? 22 : 30;
        const glyphs = [
            {
                glyph: timeFont.hours?.[String(hour)],
                fallbackWidth: glyphWidth
            },
            {
                glyph: timeFont.colon?.[":"],
                fallbackWidth: 4
            },
            {
                glyph: timeFont.minutes?.[minute],
                fallbackWidth: glyphWidth
            }
        ];
        const totalWidth = glyphs.reduce(
            (sum, entry) =>
                sum + (Number(entry.glyph?.width) || entry.fallbackWidth),
            0
        );
        let cursorX =
            offsetX + Math.floor((units * 16 - totalWidth) / 2);
        for (const entry of glyphs) {
            const width = drawDepartureBoardTimeGlyph(
                matrix,
                entry.glyph,
                cursorX,
                offsetY,
                color,
                entry.fallbackWidth
            );
            cursorX += width;
        }
    }
}

async function loadDepartureBoardTimeFont() {
    try {
        const response = await fetch(
            "fonts/font_departureBoardTime.json"
        );
        if (!response.ok) {
            throw new Error("時刻フォントを読み込めませんでした");
        }
        departureBoardTimeFont = await response.json();
    } catch (error) {
        console.error(error);
    }
}

function updateDepartureBoardTimeInputs() {
    const selectedClock =
        departureBoardSelectedPlacedItem?.item === "time"
            ? departureBoardSelectedPlacedItem
            : null;
    const time = selectedClock?.time ?? departureBoardTime;
    const hourInput = document.querySelector(
        "#departureBoardOptionGroups .departureBoardHourInput"
    );
    const minuteInput = document.querySelector(
        "#departureBoardOptionGroups .departureBoardMinuteInput"
    );
    if (hourInput) {
        hourInput.value = String(time.hour);
    }
    if (minuteInput) {
        minuteInput.value = String(time.minute);
    }
}

document.getElementById("departureBoardFrameWidth").addEventListener("change", updateDepartureBoardFrameSize);
document.getElementById("departureBoardFrameHeight").addEventListener("change", updateDepartureBoardFrameSize);
document.getElementById("departureBoardFrameWidth").addEventListener("input", checkFrameSize);
document.getElementById("departureBoardFrameHeight").addEventListener("input", checkFrameSize);
function checkFrameSize() {
    const widthInput = document.getElementById(
        "departureBoardFrameWidth"
    );
    const heightInput = document.getElementById(
        "departureBoardFrameHeight"
    );
    const width = Number(widthInput.value);
    const height = Number(heightInput.value);
    if (
        !Number.isInteger(width) ||
        width < 8 ||
        width > 27 ||
        !Number.isInteger(height) ||
        height < 1 ||
        height > 3
    ) {
        showFrameSizeError(
            "横マス数は8～27、縦マス数は1～3の整数で指定してください。"
        );
    } else {
        clearDepartureBoardError();
    }
}

function updateDepartureBoardFrameSize() {
    const widthInput = document.getElementById(
        "departureBoardFrameWidth"
    );
    const heightInput = document.getElementById(
        "departureBoardFrameHeight"
    );
    const width = Number(widthInput.value);
    const height = Number(heightInput.value);
    if (
        !Number.isInteger(width) ||
        width < 8 ||
        width > 27 ||
        !Number.isInteger(height) ||
        height < 1 ||
        height > 3
    ) {
        showFrameSizeError(
            "横マス数は8～27、縦マス数は1～3の整数で指定してください。"
        );
        return;
    }
    const outOfFrame = departureBoardPlacedItems.some(placed => {
        const itemWidth = getDepartureBoardPlacedItemWidth(
            placed,
            width
        );
        return (
            placed.x + itemWidth > width ||
            placed.y >= height
        );
    });
    if (outOfFrame) {
        showDepartureBoardError(
            "配置済みの項目が枠からはみ出すため、サイズを変更できません。"
        );

        widthInput.value = departureBoardFrameWidth;
        heightInput.value = departureBoardFrameHeight;
        return;
    }
    departureBoardFrameWidth = width;
    departureBoardFrameHeight = height;
    if (departureBoardItemSettings.approach) {
        departureBoardItemSettings.approach.widthUnits = width;
    }
    const activeDisplay = getActiveDepartureBoardDisplay();
    activeDisplay.width = width;
    activeDisplay.height = height;
    resizeDepartureBoardCanvasForActiveDisplay();
    clearDepartureBoardError();
    renderDepartureBoardLayoutGrid();
    renderDepartureBoard();
    render();
}

function getActiveDepartureBoardDisplay() {
    return departureBoardDisplays.find(
        display => display.id === departureBoardActiveDisplayId
    ) ?? departureBoardDisplays[0];
}

function getDepartureBoardOrdinal(index) {
    const numerals = [
        "一", "二", "三", "四", "五",
        "六", "七", "八", "九", "十"
    ];
    return `${numerals[index] ?? index + 1}表示目`;
}

function activateDepartureBoardDisplay(displayId, options = {}) {
    if (!options.fromPlayback) {
        stopDepartureBoardDisplayPlayback(false);
    }
    const display = departureBoardDisplays.find(
        item => item.id === displayId
    );
    if (!display) return;
    departureBoardActiveDisplayId = display.id;
    if (departureBoardLayoutMode === "station" && departureBoardLoadedStationId) {
        const stationDisplaySelect = document.getElementById(
            "departureBoardStationDisplaySelect"
        );
        if (stationDisplaySelect) {
            stationDisplaySelect.value = String(display.id);
        }
    }
    display.blinkCycleStart = Date.now();
    departureBoardPlacedItems = display.placedItems;
    departureBoardFrameWidth = display.width;
    departureBoardFrameHeight = display.height;
    departureBoardSelectedPlacedItem = null;
    departureBoardActivePlacementItem = null;
    const widthInput = document.getElementById(
        "departureBoardFrameWidth"
    );
    const heightInput = document.getElementById(
        "departureBoardFrameHeight"
    );
    if (widthInput) {
        widthInput.value = String(display.width);
    }
    if (heightInput) {
        heightInput.value = String(display.height);
    }
    resizeDepartureBoardCanvasForActiveDisplay();
    renderDepartureBoardDisplayControls();
    renderDepartureBoardItems();
    renderDepartureBoardLayoutGrid();
    renderDepartureBoard();
    render();
    updateDepartureBoardTimeInputs();
    scheduleDepartureBoardAutoLanguage();
}

function addDepartureBoardDisplay() {
    stopDepartureBoardDisplayPlayback(false);
    const source = getActiveDepartureBoardDisplay();
    const display = {
        id: departureBoardNextDisplayId++,
        name: "",
        duration: 5,
        blinkOnTime: 0.5,
        blinkOffTime: 0.5,
        blinkCycleStart: Date.now(),
        width: source.width,
        height: source.height,
        defaultLanguage: source.defaultLanguage,
        placedItems: [],
        languageCycleStart: Date.now()
    };
    departureBoardDisplays.push(display);
    activateDepartureBoardDisplay(display.id);
}

function duplicateActiveDepartureBoardDisplay() {
    stopDepartureBoardDisplayPlayback(false);
    const source = getActiveDepartureBoardDisplay();
    const copy = {
        id: departureBoardNextDisplayId++,
        name: "",
        duration: source.duration,
        width: source.width,
        height: source.height,
        defaultLanguage: source.defaultLanguage,
        placedItems: JSON.parse(
            JSON.stringify(source.placedItems)
        ),
        languageCycleStart: Date.now(),
        blinkOnTime: source.blinkOnTime,
        blinkOffTime: source.blinkOffTime,
        blinkCycleStart: Date.now()
    };
    departureBoardDisplays.push(copy);
    activateDepartureBoardDisplay(copy.id);
}

function deleteActiveDepartureBoardDisplay() {
    if (departureBoardDisplays.length <= 1) return;
    stopDepartureBoardDisplayPlayback(false);
    const index = departureBoardDisplays.findIndex(
        display => display.id === departureBoardActiveDisplayId
    );
    if (index < 0) return;
    departureBoardDisplays.splice(index, 1);
    const next = departureBoardDisplays[
        Math.min(index, departureBoardDisplays.length - 1)
    ];
    activateDepartureBoardDisplay(next.id);
}

function resizeDepartureBoardCanvasForActiveDisplay() {
    sizeLed.width = departureBoardFrameWidth * 96;
    sizeLed.height = departureBoardFrameHeight * 96;
    cacheCanvas.width = sizeLed.width;
    cacheCanvas.height = sizeLed.height;
    slideTransitionCanvas.width = sizeLed.width;
    slideTransitionCanvas.height = sizeLed.height;
}

function startDepartureBoardDisplayPlayback() {
    if (departureBoardDisplays.length < 2) {
        showDepartureBoardError(
            "自動切替には表示枠が2つ以上必要です。"
        );
        return;
    }
    departureBoardIsPlaying = true;
    renderDepartureBoardDisplayControls();
    scheduleNextDepartureBoardDisplay();
}

function stopDepartureBoardDisplayPlayback(updateUi = true) {
    if (departureBoardDisplayTimer !== null) {
        clearTimeout(departureBoardDisplayTimer);
        departureBoardDisplayTimer = null;
    }
    departureBoardIsPlaying = false;
    if (updateUi) {
        renderDepartureBoardDisplayControls();
    }
}

function scheduleNextDepartureBoardDisplay() {
    if (!departureBoardIsPlaying) return;
    if (departureBoardDisplayTimer !== null) {
        clearTimeout(departureBoardDisplayTimer);
    }
    const current = getActiveDepartureBoardDisplay();
    const durationMs = Math.max(
        500,
        Number(current.duration || 5) * 1000
    );
    departureBoardDisplayTimer = setTimeout(() => {
        const currentIndex = departureBoardDisplays.findIndex(
            display => display.id === departureBoardActiveDisplayId
        );
        const next = departureBoardDisplays[
            (currentIndex + 1) % departureBoardDisplays.length
        ];
        activateDepartureBoardDisplay(
            next.id,
            { fromPlayback: true }
        );
        scheduleNextDepartureBoardDisplay();
    }, durationMs);
}

function getDepartureBoardAutomaticLanguage(display) {
    const cycleStart =
        Number(display.languageCycleStart) || Date.now();
    const elapsed =
        ((Date.now() - cycleStart) % 18000 + 18000) % 18000;
    return elapsed < 12000 ? "ja" : "en";
}

function getDepartureBoardPlacedItemLanguage(
    placed,
    display = getActiveDepartureBoardDisplay()
) {
    const setting = placed.language ?? "default";
    const language = setting === "default"
        ? (display.defaultLanguage ?? "ja")
        : setting;
    return language === "auto"
        ? getDepartureBoardAutomaticLanguage(display)
        : language;
}

function scheduleDepartureBoardAutoLanguage() {
    if (departureBoardAutoLanguageTimer !== null) {
        clearTimeout(departureBoardAutoLanguageTimer);
        departureBoardAutoLanguageTimer = null;
    }
    const display = getActiveDepartureBoardDisplay();
    const needsAuto = display.placedItems.some(placed => {
        const itemLanguage = placed.language ?? "default";
        return itemLanguage === "auto" ||
            (
                itemLanguage === "default" &&
                display.defaultLanguage === "auto"
            );
    });
    if (!needsAuto) return;
    const elapsed =
        ((Date.now() - display.languageCycleStart) % 18000 + 18000) % 18000;
    const untilNextSwitch = elapsed < 12000
        ? 12000 - elapsed
        : 18000 - elapsed;
    departureBoardAutoLanguageTimer = setTimeout(() => {
        renderDepartureBoard();
        scheduleDepartureBoardAutoLanguage();
    }, Math.max(50, untilNextSwitch + 25));
}


function ensureDepartureBoardDisplayUI() {
    const addButton = document.getElementById(
        "departureBoardAddDisplayButton"
    );
    const duplicateButton = document.getElementById(
        "departureBoardDuplicateDisplayButton"
    );
    const playbackButton = document.getElementById(
        "departureBoardDisplayPlaybackButton"
    );
    const deleteButton = document.getElementById(
        "departureBoardDeleteDisplayButton"
    );
    const languageSelect = document.getElementById(
        "departureBoardDisplayLanguage"
    );
    const durationInput = document.getElementById(
        "departureBoardDisplayDuration"
    );
    const blinkOnTimeInput = document.getElementById(
        "departureBoardBlinkOnTime"
    );
    const blinkOffTimeInput = document.getElementById(
        "departureBoardBlinkOffTime"
    );
    if (!addButton || addButton.dataset.initialized === "true") {
        return;
    }
    addButton.dataset.initialized = "true";
    addButton.addEventListener("click", addDepartureBoardDisplay);
    duplicateButton.addEventListener(
        "click",
        duplicateActiveDepartureBoardDisplay
    );
    playbackButton.addEventListener("click", () => {
        if (departureBoardIsPlaying) {
            stopDepartureBoardDisplayPlayback();
        } else {
            startDepartureBoardDisplayPlayback();
        }
    });
    deleteButton.addEventListener("click", () => {
        if (departureBoardDisplays.length <= 1) {
            showDepartureBoardError("一表示しかないため、表示を削除できません");
            return;
        } else {
            deleteActiveDepartureBoardDisplay
        }
    });
    languageSelect.addEventListener("change", () => {
        const display = getActiveDepartureBoardDisplay();

        display.defaultLanguage = languageSelect.value;
        display.languageCycleStart = Date.now();

        renderDepartureBoard();
        scheduleDepartureBoardAutoLanguage();
    });
    durationInput.addEventListener("change", () => {
        const display = getActiveDepartureBoardDisplay();
        const duration = Number(durationInput.value);
        if (
            !Number.isInteger(duration) ||
            duration < 1 ||
            duration > 120
        ) {
            durationInput.value = display.duration;
            return;
        }
        display.duration = duration;
        normalizeDepartureBoardBlinkSettings(display);
        renderDepartureBoardDisplayControls();
        renderDepartureBoard();
        if (departureBoardIsPlaying) {
            scheduleNextDepartureBoardDisplay();
        }
    });
    blinkOnTimeInput.addEventListener("change", () => {
        updateDepartureBoardBlinkTime("on");
    });
    blinkOffTimeInput.addEventListener("change", () => {
        updateDepartureBoardBlinkTime("off");
    });
}

function renderDepartureBoardDisplayControls() {
    const tabs = document.getElementById(
        "departureBoardDisplayTabs"
    );
    const languageSelect = document.getElementById(
        "departureBoardDisplayLanguage"
    );
    const durationInput = document.getElementById(
        "departureBoardDisplayDuration"
    );
    const blinkOnTimeInput = document.getElementById(
        "departureBoardBlinkOnTime"
    );
    const blinkOffTimeInput = document.getElementById(
        "departureBoardBlinkOffTime"
    );
    const playbackButton = document.getElementById(
        "departureBoardDisplayPlaybackButton"
    );
    if (!tabs) return;
    departureBoardDisplays.forEach((display, index) => {
        display.name = getDepartureBoardOrdinal(index);
    });
    const needsRebuild =
        tabs.children.length !== departureBoardDisplays.length ||
        Array.from(tabs.children).some((button, index) =>
            Number(button.dataset.displayId) !==
            departureBoardDisplays[index].id
        );
    if (needsRebuild) {
        tabs.innerHTML = "";
        departureBoardDisplays.forEach(display => {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.displayId = display.id;
            button.addEventListener("click", () => {
                activateDepartureBoardDisplay(display.id);
            });
            tabs.appendChild(button);
        });
    }
    updateDepartureBoardDisplayTabs();
    const activeDisplay = getActiveDepartureBoardDisplay();
    languageSelect.value = activeDisplay.defaultLanguage ?? "ja";
    durationInput.value = String(activeDisplay.duration ?? 5);
    normalizeDepartureBoardBlinkSettings(activeDisplay);
    blinkOnTimeInput.value =
        activeDisplay.blinkOnTime.toFixed(2);
    blinkOffTimeInput.value =
        activeDisplay.blinkOffTime.toFixed(2);
    blinkOnTimeInput.min = "0.01";
    blinkOffTimeInput.min = "0.01";
    blinkOnTimeInput.max = "10";
    blinkOffTimeInput.max = "10";
    playbackButton.textContent = departureBoardIsPlaying
        ? "■ 停止"
        : "▶ 表示切替開始";
    playbackButton.style.backgroundColor =
        departureBoardIsPlaying
            ? "#e74c3c"
            : "#2E9D70";
}

function updateDepartureBoardDisplayTabs() {
    const buttons = document.querySelectorAll(
        "#departureBoardDisplayTabs button"
    );
    buttons.forEach(button => {
        const displayId = Number(button.dataset.displayId);
        const display = departureBoardDisplays.find(
            item => item.id === displayId
        );
        if (!display) return;
        const isActive =
            display.id === departureBoardActiveDisplayId;
        button.classList.toggle("active", isActive);
        if (departureBoardIsPlaying) {
            button.textContent = isActive
                ? display.name + "を表示中"
                : display.name;
        } else {
            button.textContent = isActive
                ? display.name + "を設定中"
                : display.name + "の設定を開く";
        }
    });
}

function normalizeDepartureBoardBlinkSettings(display) {
    let onTime = Number(display.blinkOnTime);
    let offTime = Number(display.blinkOffTime);
    if (!Number.isFinite(onTime)) {
        onTime = 0.5;
    }
    if (!Number.isFinite(offTime)) {
        offTime = 0.5;
    }
    onTime = Math.round(onTime * 100) / 100;
    offTime = Math.round(offTime * 100) / 100;
    onTime = Math.max(0.01, Math.min(10, onTime));
    offTime = Math.max(0.01, Math.min(10, offTime));
    display.blinkOnTime = onTime;
    display.blinkOffTime = offTime;
}

function updateDepartureBoardBlinkTime(changed) {
    const display = getActiveDepartureBoardDisplay();
    const input = document.getElementById(
        changed === "on"
            ? "departureBoardBlinkOnTime"
            : "departureBoardBlinkOffTime"
    );
    const value = Number(input.value);
    const centiseconds = Math.round(value * 100);
    if (
        !Number.isFinite(value) ||
        Math.abs(value * 100 - centiseconds) > 0.001 ||
        centiseconds < 1 ||
        centiseconds > 1000
    ) {
        renderDepartureBoardDisplayControls();
        return;
    }
    if (changed === "on") {
        display.blinkOnTime = centiseconds / 100;
    } else {
        display.blinkOffTime = centiseconds / 100;
    }
    display.blinkCycleStart = Date.now();
    renderDepartureBoardDisplayControls();
    renderDepartureBoard();
}

function isDepartureBoardBlinkOn(
    placedItem,
    display = getActiveDepartureBoardDisplay()
) {
    if (!placedItem || !display) return true;
    const timing = getDepartureBoardItemBlinkTiming(
        placedItem,
        display
    );
    const onTimeMs = timing.onTime * 1000;
    const offTimeMs = timing.offTime * 1000;
    const intervalMs = onTimeMs + offTimeMs;
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
        return true;
    }
    const elapsed =
        ((Date.now() - timing.cycleStart) % intervalMs + intervalMs) %
        intervalMs;
    return elapsed < onTimeMs;
}

function getDepartureBoardBlinkRemainingTime(
    placedItem,
    display = getActiveDepartureBoardDisplay()
) {
    const timing = getDepartureBoardItemBlinkTiming(
        placedItem,
        display
    );
    const onTimeMs = timing.onTime * 1000;
    const offTimeMs = timing.offTime * 1000;
    const intervalMs = onTimeMs + offTimeMs;
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
        return 100;
    }
    const elapsed =
        ((Date.now() - timing.cycleStart) % intervalMs + intervalMs) %
        intervalMs;
    return elapsed < onTimeMs
        ? onTimeMs - elapsed
        : intervalMs - elapsed;
}

function scheduleDepartureBoardBlink() {
    if (departureBoardBlinkTimer !== null) {
        clearTimeout(departureBoardBlinkTimer);
        departureBoardBlinkTimer = null;
    }
    const display = getActiveDepartureBoardDisplay();
    if (!display) return;
    const blinkingItems = display.placedItems.filter(
        placed => placed.blink
    );
    if (blinkingItems.length === 0) return;
    const remaining = Math.min(
        ...blinkingItems.map(placed =>
            getDepartureBoardBlinkRemainingTime(
                placed,
                display
            )
        )
    );
    departureBoardBlinkTimer = setTimeout(() => {
        departureBoardBlinkTimer = null;
        renderDepartureBoard();
    }, Math.max(10, remaining + 5));
}

function initializeDepartureBoardLayoutModeSelector() {
    const customButton = document.getElementById(
        "departureBoardCustomModeButton"
    );
    const stationButton = document.getElementById(
        "departureBoardStationModeButton"
    );
    const stationSelect = document.getElementById(
        "departureBoardStationLayoutSelect"
    );
    const platformSelect = document.getElementById(
        "departureBoardStationPlatformSelect"
    );
    const displaySelect = document.getElementById(
        "departureBoardStationDisplaySelect"
    );
    const departureSelect = document.getElementById(
        "departureBoardStationDepartureSelect"
    );

    if (!customButton || !stationButton || !stationSelect || !platformSelect || !displaySelect || !departureSelect) {
        return;
    }
    if (customButton.dataset.initialized === "true") return;
    customButton.dataset.initialized = "true";

    customButton.addEventListener("click", () => {
        setDepartureBoardLayoutMode("custom");
    });
    stationButton.addEventListener("click", () => {
        setDepartureBoardLayoutMode("station");
    });
    stationSelect.addEventListener("change", async () => {
        const station = departureBoardStationLayouts.find(
            entry => entry.id === stationSelect.value
        );
        if (!station) return;

        stationSelect.disabled = true;
        platformSelect.disabled = true;
        displaySelect.disabled = true;
        departureSelect.disabled = true;
        platformSelect.innerHTML = '<option value="">駅を読み込んでいます...</option>';
        displaySelect.innerHTML = '<option value="">番線を選択してください</option>';
        departureSelect.innerHTML = '<option value="">時刻表を読み込んでいます...</option>';
        document.getElementById(
            "departureBoardStationLayoutMessage"
        ).textContent = `${station.name}のレイアウトを読み込んでいます...`;

        try {
            await loadDepartureBoardStationLayout(station);
        } catch (error) {
            console.error("駅レイアウトの読み込みに失敗しました:", error);
            document.getElementById(
                "departureBoardStationLayoutMessage"
            ).textContent =
                `レイアウトを読み込めませんでした。${error.message}`;
            platformSelect.innerHTML = '<option value="">番線がありません</option>';
            displaySelect.innerHTML = '<option value="">表示がありません</option>';
            departureSelect.innerHTML = '<option value="">時刻表がありません</option>';
            departureBoardLoadedStationPlatforms = [];
            departureBoardStationTimetable = null;
        } finally {
            updateDepartureBoardStationSelectAvailability();
        }
    });
    platformSelect.addEventListener("change", () => {
        if (platformSelect.value) {
            activateDepartureBoardStationPlatform(platformSelect.value);
        }
    });
    departureSelect.addEventListener("change", () => {
        const autoUpdate = document.getElementById(
            "departureBoardStationTimetableAutoCheck"
        );
        if (autoUpdate) autoUpdate.checked = false;
        activateDepartureBoardStationTimetableDeparture(departureSelect.value);
    });
    const autoUpdate = document.getElementById(
        "departureBoardStationTimetableAutoCheck"
    );
    autoUpdate?.addEventListener("change", () => {
        if (autoUpdate.checked) {
            updateDepartureBoardStationTimetableRealtime(true);
        }
        updateDepartureBoardStationTimetableSelectState();
    });
    const approachLeadTimeInput = document.getElementById("approachLeadTime");
    approachLeadTimeInput?.addEventListener("input", () => {
        updateDepartureBoardStationTimetableRealtime(false);
    });
    if (departureBoardStationTimetableTimer === null) {
        departureBoardStationTimetableTimer = setInterval(() => {
            updateDepartureBoardStationTimetableRealtime(false);
        }, 250);
    }
    displaySelect.addEventListener("change", () => {
        const displayId = Number(displaySelect.value);
        if (!Number.isInteger(displayId)) return;
        activateDepartureBoardDisplay(displayId);
    });

    updateDepartureBoardLayoutModeUI();
}

function updateDepartureBoardLayoutModeUI() {
    const customButton = document.getElementById(
        "departureBoardCustomModeButton"
    );
    const stationButton = document.getElementById(
        "departureBoardStationModeButton"
    );
    const customPanel = document.getElementById(
        "departureBoardCustomModePanel"
    );
    const stationPanel = document.getElementById(
        "departureBoardStationModePanel"
    );
    if (!customButton || !stationButton || !customPanel || !stationPanel) {
        return;
    }

    const isCustom = departureBoardLayoutMode === "custom";
    customButton.classList.toggle("active", isCustom);
    stationButton.classList.toggle("active", !isCustom);
    customButton.setAttribute("aria-pressed", String(isCustom));
    stationButton.setAttribute("aria-pressed", String(!isCustom));
    customPanel.hidden = !isCustom;
    stationPanel.hidden = isCustom;
}

function setDepartureBoardLayoutMode(mode) {
    if (mode !== "custom" && mode !== "station") return;
    if (mode === departureBoardLayoutMode) return;

    if (mode === "station") {
        stopDepartureBoardDisplayPlayback(false);
        departureBoardCustomStateSnapshot =
            captureDepartureBoardCustomState();
        if (departureBoardBlinkTimer !== null) {
            clearTimeout(departureBoardBlinkTimer);
            departureBoardBlinkTimer = null;
        }
        if (departureBoardAutoLanguageTimer !== null) {
            clearTimeout(departureBoardAutoLanguageTimer);
            departureBoardAutoLanguageTimer = null;
        }
        departureBoardLayoutMode = "station";
        departureBoardLoadedStationId = null;
        departureBoardLoadedStationPlatforms = [];
        departureBoardLoadedPlatformId = null;
        departureBoardStationTimetable = null;
        departureBoardCurrentPlatformDepartures = [];
        departureBoardSelectedDepartureId = null;
        departureBoardApproachActive = false;
        const autoUpdate = document.getElementById(
            "departureBoardStationTimetableAutoCheck"
        );
        if (autoUpdate) autoUpdate.checked = true;
        const stationSelect = document.getElementById(
            "departureBoardStationLayoutSelect"
        );
        if (stationSelect) {
            stationSelect.value = "";
        }
        const platformSelect = document.getElementById(
            "departureBoardStationPlatformSelect"
        );
        if (platformSelect) {
            platformSelect.innerHTML = '<option value="">駅を選択してください</option>';
            platformSelect.disabled = true;
        }
        const displaySelect = document.getElementById(
            "departureBoardStationDisplaySelect"
        );
        if (displaySelect) {
            displaySelect.innerHTML =
                '<option value="">番線を選択してください</option>';
            displaySelect.disabled = true;
        }
        const departureSelect = document.getElementById(
            "departureBoardStationDepartureSelect"
        );
        if (departureSelect) {
            departureSelect.innerHTML = '<option value="">時刻表がありません</option>';
            departureSelect.disabled = true;
        }
        const timetableMessage = document.getElementById(
            "departureBoardStationTimetableMessage"
        );
        if (timetableMessage) timetableMessage.textContent = "駅を選択すると時刻表を読み込みます。";
        const canvas = document.getElementById("led");
        const context = canvas?.getContext("2d");
        if (canvas && context) {
            context.clearRect(0, 0, canvas.width, canvas.height);
        }
        document.getElementById(
            "departureBoardStationLayoutMessage"
        ).textContent = "駅のレイアウト一覧を読み込みます。";
        updateDepartureBoardLayoutModeUI();
        loadDepartureBoardStationLayoutIndex();
        return;
    }

    departureBoardLayoutMode = "custom";
    restoreDepartureBoardCustomState();
    departureBoardCustomStateSnapshot = null;
    departureBoardLoadedStationId = null;
    departureBoardLoadedStationPlatforms = [];
    departureBoardLoadedPlatformId = null;
    departureBoardStationTimetable = null;
    departureBoardCurrentPlatformDepartures = [];
    departureBoardSelectedDepartureId = null;
    departureBoardApproachActive = false;
    updateDepartureBoardLayoutModeUI();
}

function captureDepartureBoardCustomState() {
    return {
        displays: JSON.parse(JSON.stringify(departureBoardDisplays)),
        activeDisplayId: departureBoardActiveDisplayId,
        nextDisplayId: departureBoardNextDisplayId,
        items: [...departureBoardItems],
        itemSettings: JSON.parse(
            JSON.stringify(departureBoardItemSettings)
        ),
        selectedData: JSON.parse(
            JSON.stringify(departureBoardSelectedData)
        ),
        selectedPlacedItemIndex: departureBoardPlacedItems.indexOf(
            departureBoardSelectedPlacedItem
        ),
        activePlacementItem: departureBoardActivePlacementItem,
        copiedPlacedItem: departureBoardCopiedPlacedItem
            ? cloneDepartureBoardPlacedItem(departureBoardCopiedPlacedItem)
            : null,
        isPastingPlacedItem: departureBoardIsPastingPlacedItem,
        time: { ...departureBoardTime }
    };
}

function restoreDepartureBoardCustomState() {
    const snapshot = departureBoardCustomStateSnapshot;
    if (!snapshot) return;

    stopDepartureBoardDisplayPlayback(false);
    departureBoardDisplays = JSON.parse(
        JSON.stringify(snapshot.displays)
    );
    departureBoardActiveDisplayId = snapshot.activeDisplayId;
    departureBoardNextDisplayId = snapshot.nextDisplayId;
    const activeDisplay = departureBoardDisplays.find(
        display => display.id === departureBoardActiveDisplayId
    ) ?? departureBoardDisplays[0];
    if (!activeDisplay) return;

    departureBoardActiveDisplayId = activeDisplay.id;
    departureBoardPlacedItems = activeDisplay.placedItems;
    departureBoardFrameWidth = activeDisplay.width;
    departureBoardFrameHeight = activeDisplay.height;

    departureBoardItems.splice(
        0,
        departureBoardItems.length,
        ...snapshot.items
    );
    for (const key of Object.keys(departureBoardItemSettings)) {
        delete departureBoardItemSettings[key];
    }
    Object.assign(
        departureBoardItemSettings,
        JSON.parse(JSON.stringify(snapshot.itemSettings))
    );
    for (const key of Object.keys(departureBoardSelectedData)) {
        delete departureBoardSelectedData[key];
    }
    Object.assign(
        departureBoardSelectedData,
        JSON.parse(JSON.stringify(snapshot.selectedData))
    );

    departureBoardSelectedPlacedItem =
        snapshot.selectedPlacedItemIndex >= 0
            ? departureBoardPlacedItems[snapshot.selectedPlacedItemIndex] ?? null
            : null;
    departureBoardActivePlacementItem = snapshot.activePlacementItem;
    departureBoardCopiedPlacedItem = snapshot.copiedPlacedItem
        ? cloneDepartureBoardPlacedItem(snapshot.copiedPlacedItem)
        : null;
    departureBoardIsPastingPlacedItem =
        snapshot.isPastingPlacedItem;
    departureBoardTime = { ...snapshot.time };

    resizeDepartureBoardCanvasForActiveDisplay();
    renderDepartureBoardItemButtons();
    renderDepartureBoardOptionGroups();
    renderDepartureBoardDisplayControls();
    renderDepartureBoardItems();
    renderDepartureBoardLayoutGrid();
    renderDepartureBoard();
    render();
    updateDepartureBoardTimeInputs();
    scheduleDepartureBoardAutoLanguage();
}

function isSafeDepartureBoardDataFileName(fileName) {
    return typeof fileName === "string" &&
        fileName.length > 0 &&
        !fileName.includes("..") &&
        !fileName.includes("/") &&
        !fileName.includes("\\");
}

async function loadDepartureBoardStationLayoutIndex() {
    if (departureBoardStationIndexPromise) {
        await departureBoardStationIndexPromise;
        return;
    }
    if (departureBoardStationLayouts.length > 0) {
        const message = document.getElementById(
            "departureBoardStationLayoutMessage"
        );
        if (message) {
            message.textContent =
                "駅を選択すると、その駅の番線別レイアウトと時刻表を読み込みます。";
        }
        updateDepartureBoardStationSelectAvailability();
        return;
    }

    const message = document.getElementById(
        "departureBoardStationLayoutMessage"
    );
    const select = document.getElementById(
        "departureBoardStationLayoutSelect"
    );
    if (!message || !select) return;

    departureBoardStationIndexPromise = (async () => {
        try {
            const response = await fetch(
                "data/departureBoardLayouts/stations.json"
            );
            if (!response.ok) {
                throw new Error("stations.jsonを読み込めませんでした。");
            }
            const data = await response.json();
            if (!data || !Array.isArray(data.stations)) {
                throw new Error("stations.jsonのstationsは配列形式にしてください。");
            }

            departureBoardStationLayouts = data.stations.filter(entry =>
                entry &&
                typeof entry.id === "string" &&
                typeof entry.name === "string" &&
                isSafeDepartureBoardDataFileName(entry.file) &&
                (!entry.timetableFile || isSafeDepartureBoardDataFileName(entry.timetableFile)) &&
                entry.id.length > 0 &&
                entry.name.length > 0
            );

            select.innerHTML = "";
            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = "駅を選択してください";
            select.appendChild(placeholder);

            for (const station of departureBoardStationLayouts) {
                const option = document.createElement("option");
                option.value = station.id;
                option.textContent = station.name;
                select.appendChild(option);
            }

            if (departureBoardStationLayouts.length === 0) {
                message.textContent =
                    "駅のレイアウトはまだ登録されていません。stations.jsonのstations配列に駅を登録してください。";
            } else {
                message.textContent =
                    "駅を選択すると、その駅の番線別レイアウトと時刻表を読み込みます。";
            }
            updateDepartureBoardStationSelectAvailability();
        } catch (error) {
            console.error("駅一覧の読み込みに失敗しました:", error);
            select.innerHTML =
                '<option value="">駅一覧を読み込めません</option>';
            select.disabled = true;
            message.textContent =
                `${error.message} ローカルサーバーで開いているか、JSONファイルの配置を確認してください。`;
        }
    })();

    try {
        await departureBoardStationIndexPromise;
    } finally {
        departureBoardStationIndexPromise = null;
    }
}

function updateDepartureBoardStationSelectAvailability() {
    const select = document.getElementById(
        "departureBoardStationLayoutSelect"
    );
    if (!select) return;
    select.disabled =
        !departureBoardCatalogReady ||
        departureBoardStationLayouts.length === 0;
}

function normalizeDepartureBoardStationDisplay(sourceDisplay, index) {
    const width = Number(sourceDisplay.width);
    const height = Number(sourceDisplay.height);
    if (
        !Number.isInteger(width) || width < 8 || width > 27 ||
        !Number.isInteger(height) || height < 1 || height > 3
    ) {
        throw new Error(`${index + 1}番目の表示枠サイズが不正です。`);
    }
    if (!Array.isArray(sourceDisplay.placedItems)) {
        throw new Error(`${index + 1}番目の表示にplacedItemsがありません。`);
    }

    const overlayPatterns = Array.isArray(sourceDisplay.overlayPatterns) && sourceDisplay.overlayPatterns.length
        ? sourceDisplay.overlayPatterns.map((pattern, patternIndex) => ({
            id: String(pattern?.id || `pattern-${patternIndex + 1}`),
            name: String(pattern?.name || (patternIndex === 0 ? "基本パターン" : `パターン${patternIndex + 1}`)),
            conditionField: patternIndex === 0
                ? ""
                : (Object.prototype.hasOwnProperty.call(departureBoardCategoryPaths, pattern?.conditionField) && !["time", "approach"].includes(pattern.conditionField)
                    ? pattern.conditionField
                    : "trainName")
        }))
        : [{ id: "pattern-1", name: "基本パターン", conditionField: "" }];
    const overlayPatternIds = new Set(overlayPatterns.map(pattern => pattern.id));
    if (overlayPatternIds.size !== overlayPatterns.length) {
        throw new Error(`${index + 1}番目の表示に重複した重ね合わせパターンIDがあります。`);
    }

    const placedItems = sourceDisplay.placedItems.map((sourceItem, itemIndex) => {
        const item = sourceItem.item;
        const itemOptions = Array.isArray(sourceItem.itemOptions) && sourceItem.itemOptions.length > 1
            ? [...sourceItem.itemOptions]
            : [item];
        if (
            !Object.prototype.hasOwnProperty.call(departureBoardCategoryPaths, item) ||
            itemOptions[0] !== item ||
            itemOptions.some(option =>
                !Object.prototype.hasOwnProperty.call(departureBoardCategoryPaths, option)
            )
        ) {
            throw new Error(`${itemIndex + 1}番目の項目種別「${item}」は使用できません。`);
        }
        if (
            itemOptions.length > 1 &&
            (itemOptions.some(option => option === "time" || option === "approach") ||
                new Set(itemOptions).size !== itemOptions.length)
        ) {
            throw new Error(`${itemIndex + 1}番目の自動選択候補には通常の文字項目を重複なく指定してください。`);
        }
        const x = Number(sourceItem.x);
        const y = Number(sourceItem.y);
        if (
            !Number.isInteger(x) || x < 0 ||
            !Number.isInteger(y) || y < 0 || y >= height
        ) {
            throw new Error(`${itemIndex + 1}番目の項目の配置座標が不正です。`);
        }

        const isApproach = item === "approach";
        const isAuto = itemOptions.length > 1;
        const itemWidths = {};
        if (isAuto) {
            for (const option of itemOptions) {
                const range = departureBoardItemWidthRanges[option] ?? { min: 1, max: width };
                const optionWidth = Number(
                    sourceItem.itemWidths?.[option] ?? sourceItem.widthUnits ?? range.min
                );
                if (
                    !Number.isInteger(optionWidth) ||
                    optionWidth < range.min ||
                    optionWidth > Math.min(range.max, width)
                ) {
                    throw new Error(`${itemIndex + 1}番目の「${departureBoardItemNames[option] ?? option}」の幅が不正です。`);
                }
                itemWidths[option] = optionWidth;
            }
        }
        const widthUnits = isApproach
            ? width
            : isAuto
                ? Math.max(...Object.values(itemWidths))
                : Number(sourceItem.widthUnits ?? departureBoardItemWidthRanges[item]?.min ?? 1);
        if (!isAuto && !isApproach) {
            const range = departureBoardItemWidthRanges[item] ?? { min: 1, max: width };
            if (
                !Number.isInteger(widthUnits) ||
                widthUnits < range.min ||
                widthUnits > Math.min(range.max, width)
            ) {
                throw new Error(`${itemIndex + 1}番目の項目の幅が不正です。`);
            }
        }
        if (x + widthUnits > width || (isApproach && x !== 0)) {
            throw new Error(`${itemIndex + 1}番目の項目が表示枠からはみ出します。`);
        }

        // 旧形式でdataId/timeが付いているレイアウトも読み込めるようにする。
        let staticData = null;
        if (item !== "time" && sourceItem.dataId) {
            staticData = (departureBoardCatalog[item] ?? []).find(
                entry => entry.id === sourceItem.dataId
            ) ?? null;
            if (!staticData) {
                throw new Error(`${itemIndex + 1}番目の項目のdataId「${sourceItem.dataId}」が見つかりません。`);
            }
        }

        let staticTime = null;
        if (item === "time" && sourceItem.time) {
            const hour = Number(sourceItem.time.hour);
            const minute = Number(sourceItem.time.minute);
            if (
                !Number.isInteger(hour) || hour < 0 || hour > 23 ||
                !Number.isInteger(minute) || minute < 0 || minute > 59
            ) {
                throw new Error(`${itemIndex + 1}番目の時刻項目の値が不正です。`);
            }
            staticTime = { hour, minute };
        }

        const defaults = departureBoardItemDefaults[item] ?? {};
        const color = /^#[0-9a-f]{6}$/i.test(sourceItem.color ?? "")
            ? sourceItem.color
            : defaults.color ?? "#ffffff";
        const backgroundColor = /^#[0-9a-f]{6}$/i.test(sourceItem.backgroundColor ?? "")
            ? sourceItem.backgroundColor
            : defaults.backgroundColor ?? "#000000";
        const allowedLanguages = ["default", "ja", "en", "auto"];
        const language = allowedLanguages.includes(sourceItem.language)
            ? sourceItem.language
            : "default";
        const conditionField = String(sourceItem.conditionField ?? "");
        if (conditionField && (
            !Object.prototype.hasOwnProperty.call(departureBoardCategoryPaths, conditionField) ||
            ["time", "approach"].includes(conditionField)
        )) {
            throw new Error(`${itemIndex + 1}番目の項目の表示条件が不正です。`);
        }
        const conditionMode = sourceItem.conditionMode === "missing" ? "missing" : "present";
        const compositeGroup = sourceItem.compositeGroup == null
            ? null
            : String(sourceItem.compositeGroup);

        return {
            item,
            overlayGroup: overlayPatternIds.has(String(sourceItem.overlayGroup)) ? String(sourceItem.overlayGroup) : overlayPatterns[0].id,
            overlayActive: String(sourceItem.overlayGroup || overlayPatterns[0].id) === overlayPatterns[0].id,
            conditionField,
            conditionMode,
            compositeGroup,
            itemOptions: itemOptions.length > 1 ? itemOptions : null,
            itemWidths: isAuto ? itemWidths : null,
            currentItem: item,
            x,
            y,
            data: staticData,
            staticData,
            widthUnits,
            color,
            staticColor: color,
            backgroundColor,
            staticBackgroundColor: backgroundColor,
            language,
            time: staticTime,
            staticTime,
            blink: Boolean(sourceItem.blink),
            blinkTimingMode:
                sourceItem.blinkTimingMode === "custom"
                    ? "custom"
                    : "default",
            blinkOnTime:
                sourceItem.blinkTimingMode === "custom"
                    ? normalizeDepartureBoardBlinkTime(
                        sourceItem.blinkOnTime,
                        sourceDisplay.blinkOnTime ?? 0.5
                    )
                    : null,
            blinkOffTime:
                sourceItem.blinkTimingMode === "custom"
                    ? normalizeDepartureBoardBlinkTime(
                        sourceItem.blinkOffTime,
                        sourceDisplay.blinkOffTime ?? 0.5
                    )
                    : null,
            blinkCycleStart:
                sourceItem.blinkTimingMode === "custom"
                    ? Date.now()
                    : null
        };
    });

    for (let i = 0; i < placedItems.length; i++) {
        const current = placedItems[i];
        const currentWidth = getDepartureBoardPlacedItemWidth(current, width);
        for (let j = i + 1; j < placedItems.length; j++) {
            const other = placedItems[j];
            const otherWidth = getDepartureBoardPlacedItemWidth(other, width);
            if (
                current.overlayGroup === other.overlayGroup &&
                current.y === other.y &&
                current.x < other.x + otherWidth &&
                current.x + currentWidth > other.x &&
                !areDepartureBoardPlacementConditionsExclusive(current, other)
            ) {
                throw new Error(`${index + 1}番目の表示に重なっている項目があります。`);
            }
        }
    }

    return {
        id: index + 1,
        name: sourceDisplay.name || `${index + 1}表示目`,
        stationLabel: sourceDisplay.name || `${index + 1}表示目`,
        duration: Number(sourceDisplay.duration) > 0 ? Number(sourceDisplay.duration) : 6,
        blinkOnTime: Number(sourceDisplay.blinkOnTime) > 0 ? Number(sourceDisplay.blinkOnTime) : 0.5,
        blinkOffTime: Number(sourceDisplay.blinkOffTime) > 0 ? Number(sourceDisplay.blinkOffTime) : 0.5,
        blinkCycleStart: Date.now(),
        width,
        height,
        defaultLanguage: ["ja", "en", "auto"].includes(sourceDisplay.defaultLanguage)
            ? sourceDisplay.defaultLanguage
            : "ja",
        overlayPatterns,
        placedItems,
        languageCycleStart: Date.now()
    };
}

function getDepartureBoardTimetableField(departure, item) {
    if (!departure || typeof departure !== "object") return undefined;
    if (departure.fields && Object.prototype.hasOwnProperty.call(departure.fields, item)) {
        return departure.fields[item];
    }
    return departure[item];
}

function hasDepartureBoardTimetableValue(value) {
    if (value === undefined || value === null || value === "" || value === false) {
        return false;
    }
    if (typeof value === "string") return value.trim().length > 0;
    if (typeof value === "number") return Number.isFinite(value);
    if (typeof value === "object") {
        return [value.id, value.dataId, value.name, value.nameEn, value.value, value.mode, value.type]
            .some(part => part !== undefined && part !== null && String(part).trim() !== "");
    }
    return true;
}

function areDepartureBoardPlacementConditionsExclusive(a, b) {
    return Boolean(
        a?.compositeGroup &&
        a.compositeGroup === b?.compositeGroup &&
        a.conditionField &&
        a.conditionField === b?.conditionField &&
        ["present", "missing"].includes(a.conditionMode) &&
        ["present", "missing"].includes(b.conditionMode) &&
        a.conditionMode !== b.conditionMode
    );
}

function doesDepartureBoardPlacementConditionMatch(placed, departure) {
    if (!placed?.conditionField) return true;
    const hasValue = hasDepartureBoardTimetableValue(
        getDepartureBoardTimetableField(departure, placed.conditionField)
    );
    return placed.conditionMode === "missing" ? !hasValue : hasValue;
}

function getDepartureBoardActiveOverlayPatternId(display, departure) {
    const patterns = Array.isArray(display?.overlayPatterns) && display.overlayPatterns.length
        ? display.overlayPatterns
        : [{ id: "pattern-1", conditionField: "" }];
    const matched = patterns.slice(1).find(pattern =>
        pattern.conditionField && hasDepartureBoardTimetableValue(
            getDepartureBoardTimetableField(departure, pattern.conditionField)
        )
    );
    return matched?.id ?? patterns[0].id;
}

function getDepartureBoardGreenCarMode(value) {
    const raw = value && typeof value === "object"
        ? [value.mode, value.type, value.id, value.dataId, value.name, value.nameEn, value.value]
            .filter(entry => entry !== undefined && entry !== null)
            .join(" ")
        : String(value ?? "");
    if (/(自由席|free|unreserved|non[- ]?reserved)/i.test(raw)) return "free";
    if (/(指定席|reserved)/i.test(raw)) return "reserved";
    return null;
}

function resolveDepartureBoardTimetableCatalogItem(item, value) {
    if (value === undefined || value === null || value === "") return null;
    const entries = departureBoardCatalog[item] ?? [];
    const key = typeof value === "object"
        ? value.id ?? value.dataId ?? value.name ?? value.nameEn ?? value.value ?? value.mode ?? value.type
        : value;
    const text = String(key ?? value);
    const exactMatch = entries.find(entry =>
        String(entry.id ?? "") === text ||
        String(entry.name ?? "") === text ||
        String(entry.nameEn ?? "") === text
    );
    if (exactMatch) return exactMatch;

    // グリーン車は自由席・指定席の表記ゆれを吸収してカタログ項目を探す。
    if (item === "greenCar") {
        const mode = getDepartureBoardGreenCarMode(value);
        if (mode) {
            const pattern = mode === "free"
                ? /(自由席|free|unreserved|non[- ]?reserved)/i
                : /(指定席|(?<!un)reserved)/i;
            return entries.find(entry => {
                const searchable = [
                    entry.id, entry.name, entry.nameEn, entry.label,
                    entry.title, entry.mode, entry.type, entry.category
                ].filter(part => part !== undefined && part !== null).join(" ");
                return pattern.test(searchable);
            }) ?? null;
        }
    }

    return null;
}

function parseDepartureBoardTimetableTime(value) {
    if (value && typeof value === "object") {
        const hour = Number(value.hour);
        const minute = Number(value.minute);
        if (
            Number.isInteger(hour) && hour >= 0 && hour <= 28 &&
            Number.isInteger(minute) && minute >= 0 && minute <= 59
        ) {
            return { hour, minute };
        }
        return null;
    }
    if (typeof value !== "string") return null;
    const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
    if (!match) return null;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 28 || minute > 59) return null;
    return { hour, minute };
}

function getDepartureBoardServiceTimeSeconds(now = new Date()) {
    let hour = now.getHours();
    if (hour < 4) hour += 24;
    return hour * 3600 + now.getMinutes() * 60 + now.getSeconds() +
        now.getMilliseconds() / 1000;
}

function getDepartureBoardTimetableServiceTimeSeconds(departure) {
    const time = parseDepartureBoardTimetableTime(
        getDepartureBoardTimetableField(departure, "time")
    );
    if (!time) return null;
    const hour = time.hour < 4 ? time.hour + 24 : time.hour;
    return hour * 3600 + time.minute * 60;
}

function getDepartureBoardApproachLeadTime() {
    const input = document.getElementById("approachLeadTime");
    const value = Number(input?.value);
    if (!Number.isFinite(value)) return 15;
    return Math.max(1, Math.min(300, Math.trunc(value)));
}

function updateDepartureBoardStationTimetableSelectState() {
    const select = document.getElementById(
        "departureBoardStationDepartureSelect"
    );
    const autoUpdate = document.getElementById(
        "departureBoardStationTimetableAutoCheck"
    );
    if (!select) return;
    select.disabled = departureBoardCurrentPlatformDepartures.length === 0;
    if (autoUpdate?.checked) {
        select.title = "現在時刻に合わせて自動選択しています。手動選択する場合は自動更新のチェックを外してください。";
    } else {
        select.title = "時刻表から表示する列車を選択します。";
    }
}

function updateDepartureBoardStationTimetableRealtime(forceRender = false) {
    if (departureBoardLayoutMode !== "station") return;

    const autoUpdate = document.getElementById(
        "departureBoardStationTimetableAutoCheck"
    );
    const nowSeconds = getDepartureBoardServiceTimeSeconds();
    const previousApproachActive = departureBoardApproachActive;
    const previousDepartureId = departureBoardSelectedDepartureId;
    let selected = null;
    let remainingSeconds = null;

    if (autoUpdate?.checked) {
        const upcoming = getDepartureBoardOrderedTimetableEntries()
            .filter(entry =>
                entry.timeSeconds !== null &&
                entry.timeSeconds + 6 > nowSeconds
            )[0] ?? null;

        selected = upcoming?.entry ?? null;
        departureBoardSelectedDepartureId = selected?.key ?? null;
        remainingSeconds = upcoming
            ? upcoming.timeSeconds - nowSeconds
            : null;

        const select = document.getElementById(
            "departureBoardStationDepartureSelect"
        );
        if (select) select.value = departureBoardSelectedDepartureId ?? "";
    } else {
        selected = departureBoardCurrentPlatformDepartures.find(
            entry => entry.key === departureBoardSelectedDepartureId
        ) ?? null;
        const timeSeconds = selected
            ? getDepartureBoardTimetableServiceTimeSeconds(selected.source)
            : null;
        remainingSeconds = timeSeconds === null
            ? null
            : timeSeconds - nowSeconds;
    }

    departureBoardApproachActive = Boolean(
        selected &&
        remainingSeconds > 0 &&
        remainingSeconds <= getDepartureBoardApproachLeadTime()
    );

    const departureChanged =
        previousDepartureId !== departureBoardSelectedDepartureId;
    const approachChanged =
        previousApproachActive !== departureBoardApproachActive;

    if (departureChanged) {
        applyDepartureBoardStationTimetableToLayout(false);
        const message = document.getElementById(
            "departureBoardStationTimetableMessage"
        );
        if (message) {
            message.textContent = selected
                ? `次の列車：${makeDepartureBoardTimetableOptionLabel(selected.source)}`
                : "本日のこれ以降の列車はありません。";
        }
    }

    if (departureChanged || approachChanged || forceRender) {
        updateDepartureBoardStationTimetableSelectState();
        renderDepartureBoard();
        render();
    }
}

function getDepartureBoardTimetableValueLabel(item, value) {
    if (value === undefined || value === null || value === "") return "";
    const resolved = resolveDepartureBoardTimetableCatalogItem(item, value);
    if (resolved) return resolved.name ?? resolved.nameEn ?? String(value);
    if (typeof value === "object") {
        return String(value.name ?? value.nameEn ?? value.id ?? value.dataId ?? "");
    }
    return String(value);
}

function getDepartureBoardPlatformDepartures(platform) {
    const departures = Array.isArray(departureBoardStationTimetable?.departures)
        ? departureBoardStationTimetable.departures
        : [];
    const matched = departures.filter(departure => {
        const platformId = departure.platformId ?? departure.platform_id;
        const platformValue = departure.platform;
        if (platformId !== undefined && platformId !== null) {
            return String(platformId) === String(platform.id);
        }
        if (platformValue !== undefined && platformValue !== null) {
            return String(platformValue) === String(platform.id) ||
                String(platformValue) === String(platform.name);
        }
        return departureBoardLoadedStationPlatforms.length === 1;
    });
    return matched.map((departure, index) => ({
        key: String(departure.id ?? `departure-${index + 1}`),
        source: departure,
        originalIndex: index
    }));
}

function makeDepartureBoardTimetableOptionLabel(departure) {
    const timeValue = getDepartureBoardTimetableField(departure, "time");
    const time = typeof timeValue === "string"
        ? timeValue
        : timeValue && typeof timeValue === "object"
            ? `${String(timeValue.hour ?? "").padStart(2, "0")}:${String(timeValue.minute ?? "").padStart(2, "0")}`
            : "時刻未設定";
    const type = getDepartureBoardTimetableValueLabel("type", getDepartureBoardTimetableField(departure, "type"));
    const line = getDepartureBoardTimetableValueLabel("line", getDepartureBoardTimetableField(departure, "line"));
    const trainName = getDepartureBoardTimetableValueLabel("trainName", getDepartureBoardTimetableField(departure, "trainName"));
    const trainNumber = getDepartureBoardTimetableValueLabel("trainNumber", getDepartureBoardTimetableField(departure, "trainNumber"));
    const destination = getDepartureBoardTimetableValueLabel("destination", getDepartureBoardTimetableField(departure, "destination"));
    return [time, type, line, trainName, trainNumber, destination].filter(Boolean).join("　");
}

function getDepartureBoardOrderedTimetableEntries() {
    return departureBoardCurrentPlatformDepartures
        .map(entry => ({
            entry,
            timeSeconds: getDepartureBoardTimetableServiceTimeSeconds(entry.source)
        }))
        .sort((a, b) => {
            if (a.timeSeconds === null && b.timeSeconds === null) {
                return a.entry.originalIndex - b.entry.originalIndex;
            }
            if (a.timeSeconds === null) return 1;
            if (b.timeSeconds === null) return -1;
            return a.timeSeconds - b.timeSeconds ||
                a.entry.originalIndex - b.entry.originalIndex;
        });
}

function getDepartureBoardTimetableColor(departure, item, colorPart) {
    if (!departure || typeof departure !== "object") return null;

    const fieldColors = departure.colors?.[item];
    const value = colorPart === "text"
        ? fieldColors?.text ?? fieldColors?.textColor
        : fieldColors?.background ?? fieldColors?.backgroundColor;

    if (/^#[0-9a-f]{6}$/i.test(String(value ?? ""))) {
        return String(value);
    }

    // 旧形式のtypeColorも読み込めるようにする。
    if (item === "type" && colorPart === "text" &&
        /^#[0-9a-f]{6}$/i.test(String(departure.typeColor ?? ""))) {
        return String(departure.typeColor);
    }

    return null;
}

function applyDepartureBoardStationTimetableToLayout(shouldRender = true) {
    const orderedEntries = getDepartureBoardOrderedTimetableEntries();
    const selectedIndex = orderedEntries.findIndex(
        entry => entry.entry.key === departureBoardSelectedDepartureId
    );
    const rowEntries = selectedIndex >= 0
        ? orderedEntries.slice(selectedIndex)
        : [];

    for (const display of departureBoardDisplays) {
        const patternByRow = new Map();
        for (const placed of display.placedItems) {
            const departure = rowEntries[placed.y]?.entry.source ?? null;
            if (!patternByRow.has(placed.y)) {
                patternByRow.set(
                    placed.y,
                    getDepartureBoardActiveOverlayPatternId(display, departure)
                );
            }
            const activePatternId = patternByRow.get(placed.y);
            const patternMatches = placed.overlayGroup === activePatternId;
            const conditionMatches = doesDepartureBoardPlacementConditionMatch(
                placed,
                departure
            );
            placed.overlayActive = patternMatches && conditionMatches;
            if (!placed.overlayActive) {
                placed.data = null;
                placed.time = placed.item === "time" ? { hour: -1, minute: -1 } : placed.time;
                continue;
            }
            const itemOptions = Array.isArray(placed.itemOptions) && placed.itemOptions.length > 1
                ? placed.itemOptions
                : null;
            if (placed.item === "approach") {
                placed.currentItem = "approach";
                placed.data = placed.staticData ?? placed.data ?? null;
                continue;
            }

            const defaultTextColor = placed.staticColor ?? placed.color ?? "#ffffff";
            const defaultBackgroundColor =
                placed.staticBackgroundColor ?? placed.backgroundColor ?? "#000000";

            if (!departure) {
                placed.currentItem = placed.item;
                placed.color = defaultTextColor;
                placed.backgroundColor = defaultBackgroundColor;
                if (placed.item === "time") {
                    placed.time = { hour: -1, minute: -1 };
                } else {
                    placed.data = null;
                }
                continue;
            }

            let displayItem = placed.item;
            let displayValue;
            let hasDisplayValue = false;

            if (itemOptions) {
                // 候補を上から確認し、この列車に値が入っている最初の項目を採用する。
                for (const option of itemOptions) {
                    const candidateValue = getDepartureBoardTimetableField(departure, option);
                    if (!hasDepartureBoardTimetableValue(candidateValue)) continue;
                    displayItem = option;
                    displayValue = candidateValue;
                    hasDisplayValue = true;
                    break;
                }
            } else {
                displayItem = placed.item;
                displayValue = getDepartureBoardTimetableField(departure, displayItem);
                hasDisplayValue = hasDepartureBoardTimetableValue(displayValue);
            }

            placed.currentItem = displayItem;
            placed.color = getDepartureBoardTimetableColor(
                departure,
                displayItem,
                "text"
            ) ?? defaultTextColor;
            placed.backgroundColor = getDepartureBoardTimetableColor(
                departure,
                displayItem,
                "background"
            ) ?? defaultBackgroundColor;

            if (displayItem === "time") {
                const timetableTime = parseDepartureBoardTimetableTime(displayValue);
                placed.time = timetableTime ?? placed.staticTime ?? { hour: -1, minute: -1 };
                continue;
            }

            const timetableItem = hasDisplayValue
                ? resolveDepartureBoardTimetableCatalogItem(displayItem, displayValue)
                : null;
            if (itemOptions) {
                // 自動選択欄は、どの候補にも値がない列車では空欄にする。
                placed.data = hasDisplayValue ? timetableItem : null;
                continue;
            }

            const hasExplicitField =
                (departure.fields && Object.prototype.hasOwnProperty.call(departure.fields, placed.item)) ||
                Object.prototype.hasOwnProperty.call(departure, placed.item);
            if (hasExplicitField) {
                // 時刻表側に項目が明示されている場合、空欄や未解決値で固定表示へ戻さない。
                placed.data = timetableItem;
            } else {
                placed.data = placed.staticData ?? null;
            }
        }
    }

    if (shouldRender) {
        renderDepartureBoard();
        renderDepartureBoardLayoutGrid();
        render();
    }
}

function activateDepartureBoardStationTimetableDeparture(departureId) {
    departureBoardSelectedDepartureId = departureId || null;
    applyDepartureBoardStationTimetableToLayout(false);
    updateDepartureBoardStationTimetableRealtime(true);
    const message = document.getElementById(
        "departureBoardStationTimetableMessage"
    );
    if (!message) return;
    if (!departureBoardCurrentPlatformDepartures.length) {
        message.textContent = "この番線の時刻表データはありません。";
        return;
    }
    const selected = departureBoardCurrentPlatformDepartures.find(
        entry => entry.key === departureBoardSelectedDepartureId
    );
    message.textContent = selected
        ? `${makeDepartureBoardTimetableOptionLabel(selected.source)}を表示しています。`
        : "列車を選択してください。";
}

function updateDepartureBoardStationTimetableSelect() {
    const select = document.getElementById(
        "departureBoardStationDepartureSelect"
    );
    const message = document.getElementById(
        "departureBoardStationTimetableMessage"
    );
    if (!select) return;

    const platform = departureBoardLoadedStationPlatforms.find(
        entry => String(entry.id) === String(departureBoardLoadedPlatformId)
    );
    departureBoardCurrentPlatformDepartures = platform
        ? getDepartureBoardPlatformDepartures(platform)
        : [];
    select.innerHTML = "";

    if (!departureBoardStationTimetable) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "時刻表JSONが登録されていません";
        select.appendChild(option);
        select.disabled = true;
        departureBoardSelectedDepartureId = null;
        departureBoardApproachActive = false;
        applyDepartureBoardStationTimetableToLayout(false);
        if (message) message.textContent = "stations.jsonのtimetableFileに時刻表JSONを指定してください。";
        return;
    }

    if (departureBoardCurrentPlatformDepartures.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "この番線の列車はありません";
        select.appendChild(option);
        select.disabled = true;
        departureBoardSelectedDepartureId = null;
        departureBoardApproachActive = false;
        applyDepartureBoardStationTimetableToLayout(false);
        if (message) message.textContent = "この番線に対応するdeparturesがありません。";
        return;
    }

    for (const entry of departureBoardCurrentPlatformDepartures) {
        const option = document.createElement("option");
        option.value = entry.key;
        option.textContent = makeDepartureBoardTimetableOptionLabel(entry.source);
        select.appendChild(option);
    }
    select.disabled = false;
    const autoUpdate = document.getElementById(
        "departureBoardStationTimetableAutoCheck"
    );
    if (autoUpdate) autoUpdate.checked = true;
    departureBoardSelectedDepartureId = null;
    updateDepartureBoardStationTimetableRealtime(true);
    updateDepartureBoardStationTimetableSelectState();
    if (message && !departureBoardSelectedDepartureId) {
        message.textContent = `${departureBoardCurrentPlatformDepartures.length}本の列車を読み込みましたが、本日のこれ以降の列車はありません。`;
    }
}

function activateDepartureBoardStationPlatform(platformId) {
    const platform = departureBoardLoadedStationPlatforms.find(
        entry => String(entry.id) === String(platformId)
    );
    if (!platform) return;
    if (!Array.isArray(platform.displays) || platform.displays.length === 0) {
        throw new Error(`${platform.name}に表示レイアウトがありません。`);
    }

    stopDepartureBoardDisplayPlayback(false);
    const normalizedDisplays = platform.displays.map(
        (sourceDisplay, index) => normalizeDepartureBoardStationDisplay(sourceDisplay, index)
    );
    departureBoardLoadedPlatformId = platform.id;
    departureBoardDisplays = normalizedDisplays;
    departureBoardNextDisplayId = normalizedDisplays.length + 1;
    departureBoardActiveDisplayId = normalizedDisplays[0].id;

    const usedItemIds = [...new Set(
        normalizedDisplays.flatMap(display => display.placedItems.flatMap(placed =>
            placed.itemOptions?.length > 1 ? placed.itemOptions : [placed.item]
        ))
    )];
    departureBoardItems.splice(0, departureBoardItems.length, ...usedItemIds);
    for (const key of Object.keys(departureBoardItemSettings)) {
        delete departureBoardItemSettings[key];
    }
    for (const item of usedItemIds) {
        const defaults = departureBoardItemDefaults[item] ?? {
            color: "#ffffff",
            backgroundColor: "#000000",
            blink: false
        };
        const firstPlaced = normalizedDisplays.flatMap(display => display.placedItems)
            .find(placed => placed.item === item || placed.itemOptions?.includes(item));
        departureBoardItemSettings[item] = {
            widthUnits: firstPlaced?.itemWidths?.[item] ?? firstPlaced?.widthUnits ?? 1,
            ...defaults,
            language: "default"
        };
        const activePlaced = normalizedDisplays.flatMap(display => display.placedItems)
            .find(placed => (placed.currentItem ?? placed.item) === item && placed.data);
        if (activePlaced?.data) {
            departureBoardSelectedData[item] = activePlaced.data;
        } else {
            delete departureBoardSelectedData[item];
        }
    }
    for (const key of Object.keys(departureBoardSelectedData)) {
        if (!usedItemIds.includes(key)) delete departureBoardSelectedData[key];
    }

    departureBoardSelectedPlacedItem = null;
    departureBoardActivePlacementItem = null;
    departureBoardIsPastingPlacedItem = false;
    departureBoardCopiedPlacedItem = null;

    const platformSelect = document.getElementById(
        "departureBoardStationPlatformSelect"
    );
    if (platformSelect) platformSelect.value = String(platform.id);

    const displaySelect = document.getElementById(
        "departureBoardStationDisplaySelect"
    );
    displaySelect.innerHTML = "";
    normalizedDisplays.forEach(display => {
        const option = document.createElement("option");
        option.value = String(display.id);
        option.textContent = display.stationLabel;
        displaySelect.appendChild(option);
    });
    displaySelect.disabled = normalizedDisplays.length <= 1;
    displaySelect.value = String(normalizedDisplays[0].id);

    updateDepartureBoardStationTimetableSelect();
    activateDepartureBoardDisplay(normalizedDisplays[0].id);
}

async function loadDepartureBoardStationLayout(station) {
    if (!departureBoardCatalogReady) {
        throw new Error("発車標の項目データを読み込んでいます。少し待ってから再度選択してください。");
    }
    if (!isSafeDepartureBoardDataFileName(station.file)) {
        throw new Error("駅レイアウトJSONのファイル名が不正です。");
    }

    const response = await fetch(
        `data/departureBoardLayouts/${encodeURIComponent(station.file)}`
    );
    if (!response.ok) {
        throw new Error(`${station.file}を読み込めませんでした。`);
    }
    const layout = await response.json();
    if (!layout || typeof layout !== "object") {
        throw new Error("駅レイアウトJSONの形式が不正です。");
    }

    let platforms = layout.platforms;
    // 以前のdisplays直下形式も、単一番線として後方互換で読み込む。
    if (!Array.isArray(platforms) && Array.isArray(layout.displays)) {
        platforms = [{ id: "platform-1", name: "番線", displays: layout.displays }];
    }
    if (!Array.isArray(platforms) || platforms.length === 0) {
        throw new Error("駅レイアウトJSONにplatformsがありません。");
    }
    const validPlatforms = platforms.filter(platform =>
        platform &&
        (typeof platform.id === "string" || typeof platform.id === "number") &&
        typeof platform.name === "string" &&
        Array.isArray(platform.displays) &&
        platform.displays.length > 0
    );
    if (validPlatforms.length === 0) {
        throw new Error("有効な番線がありません。platformsのid・name・displaysを確認してください。");
    }
    departureBoardLoadedStationId = station.id;
    departureBoardLoadedStationPlatforms = validPlatforms;
    departureBoardLoadedPlatformId = null;

    // 時刻表JSONは駅レイアウトとは別ファイル。未登録・不正でもレイアウト自体は利用できる。
    departureBoardStationTimetable = null;
    let timetableWarning = "";
    if (station.timetableFile) {
        if (!isSafeDepartureBoardDataFileName(station.timetableFile)) {
            timetableWarning = "時刻表JSONのファイル名が不正です。";
        } else {
            try {
                const timetableResponse = await fetch(
                    `data/departureBoardTimetables/${encodeURIComponent(station.timetableFile)}`
                );
                if (!timetableResponse.ok) {
                    throw new Error(`${station.timetableFile}を読み込めませんでした。`);
                }
                const timetable = await timetableResponse.json();
                if (!timetable || !Array.isArray(timetable.departures)) {
                    throw new Error("時刻表JSONのdeparturesは配列にしてください。");
                }
                if (timetable.stationId && timetable.stationId !== station.id) {
                    throw new Error("時刻表JSONのstationIdが選択中の駅と一致しません。");
                }
                departureBoardStationTimetable = timetable;
            } catch (error) {
                console.error("時刻表JSONの読み込みに失敗しました:", error);
                timetableWarning = `時刻表を読み込めませんでした。${error.message}`;
            }
        }
    } else {
        timetableWarning = "stations.jsonにtimetableFileが指定されていません。";
    }

    const platformSelect = document.getElementById(
        "departureBoardStationPlatformSelect"
    );
    platformSelect.innerHTML = "";
    validPlatforms.forEach(platform => {
        const option = document.createElement("option");
        option.value = String(platform.id);
        option.textContent = platform.name;
        platformSelect.appendChild(option);
    });
    platformSelect.disabled = validPlatforms.length <= 1;
    platformSelect.value = String(validPlatforms[0].id);

    activateDepartureBoardStationPlatform(validPlatforms[0].id);

    const stationName = layout.name || station.name;
    document.getElementById(
        "departureBoardStationLayoutMessage"
    ).textContent = timetableWarning
        ? `${stationName}のレイアウトを読み込みました。${timetableWarning}`
        : `${stationName}のレイアウトと時刻表を読み込みました。番線・表示・列車を選択できます。`;
}

initializeDepartureBoardLayoutModeSelector();

function normalizeDepartureBoardBlinkTime(
    value,
    fallback = 0.5
) {
    let time =
        value === null || value === undefined || value === ""
            ? NaN
            : Number(value);

    if (!Number.isFinite(time)) {
        time = Number(fallback);
    }

    if (!Number.isFinite(time)) {
        time = 0.5;
    }

    time = Math.round(time * 100) / 100;

    return Math.max(0.01, Math.min(10, time));
}

function getDepartureBoardItemBlinkTiming(
    placedItem,
    display = getActiveDepartureBoardDisplay()
) {
    if (!display) {
        return {
            onTime: 0.5,
            offTime: 0.5,
            cycleStart: Date.now()
        };
    }
    const defaultOnTime = normalizeDepartureBoardBlinkTime(
        display.blinkOnTime,
        0.5
    );
    const defaultOffTime = normalizeDepartureBoardBlinkTime(
        display.blinkOffTime,
        0.5
    );
    const useCustomTiming =
        placedItem?.blinkTimingMode === "custom";
    if (!useCustomTiming) {
        return {
            onTime: defaultOnTime,
            offTime: defaultOffTime,
            cycleStart:
                Number(display.blinkCycleStart) || Date.now()
        };
    }
    if (
        !Number.isFinite(Number(placedItem.blinkCycleStart))
    ) {
        placedItem.blinkCycleStart = Date.now();
    }
    return {
        onTime: normalizeDepartureBoardBlinkTime(
            placedItem.blinkOnTime,
            defaultOnTime
        ),
        offTime: normalizeDepartureBoardBlinkTime(
            placedItem.blinkOffTime,
            defaultOffTime
        ),
        cycleStart: Number(placedItem.blinkCycleStart)
    };
}

function setDepartureBoardItemBlinkTimingMode(
    placedItem,
    enabled,
    display = getActiveDepartureBoardDisplay()
) {
    if (!placedItem || !display) return;
    if (enabled) {
        placedItem.blinkTimingMode = "custom";
        placedItem.blinkOnTime =
            normalizeDepartureBoardBlinkTime(
                display.blinkOnTime,
                0.5
            );
        placedItem.blinkOffTime =
            normalizeDepartureBoardBlinkTime(
                display.blinkOffTime,
                0.5
            );
        placedItem.blinkCycleStart = Date.now();
    } else {
        placedItem.blinkTimingMode = "default";
        placedItem.blinkOnTime = null;
        placedItem.blinkOffTime = null;
        placedItem.blinkCycleStart = null;
    }
}

(function () {
    "use strict";

    if (typeof renderDepartureBoard !== "function") {
        console.error("departureBoard.js の読み込み後に追加してください。");
        return;
    }

    let stationLayoutContext = null;
    const originalRenderDepartureBoard = renderDepartureBoard;
    const originalGetPlacedItemLanguage = getDepartureBoardPlacedItemLanguage;

    function hasValue(value) {
        if (value === undefined || value === null || value === false) return false;
        if (typeof value === "string") return value.trim().length > 0;
        if (Array.isArray(value)) return value.length > 0;
        if (typeof value === "object") return Object.keys(value).length > 0;
        return true;
    }

    function getField(train, field) {
        if (!train || typeof train !== "object" || !field) return undefined;
        return train[field];
    }

    function findCatalogEntry(item, value) {
        if (value && typeof value === "object" && value.variants) {
            return value;
        }

        const entries = departureBoardCatalog[item] || [];
        if (!entries.length) return null;

        const possibleValues = value && typeof value === "object"
            ? [value.id, value.key, value.name, value.value, value.label, value.text]
            : [value];

        const targets = possibleValues
            .filter(hasValue)
            .map(candidate => String(candidate).trim());

        for (const target of targets) {
            const found = entries.find(entry =>
                String(entry.id ?? "") === target ||
                String(entry.name ?? "") === target
            );
            if (found) return found;
        }

        if ((value === true || value === 1 || value === "true") && entries.length === 1) {
            return entries[0];
        }

        return null;
    }

    function parseTrainTime(value) {
        if (value && typeof value === "object") {
            const hour = Number(value.hour);
            const minute = Number(value.minute);

            if (
                Number.isInteger(hour) && hour >= 0 && hour <= 23 &&
                Number.isInteger(minute) && minute >= 0 && minute <= 59
            ) {
                return { hour, minute };
            }

            value = value.time ?? value.value ?? value.text;
        }

        if (typeof value !== "string" && typeof value !== "number") return null;

        const match = /^(\d{1,2})[:：](\d{2})$/.exec(String(value).trim());
        if (!match) return null;

        const hour = Number(match[1]);
        const minute = Number(match[2]);

        if (
            !Number.isInteger(hour) || hour < 0 || hour > 23 ||
            !Number.isInteger(minute) || minute < 0 || minute > 59
        ) {
            return null;
        }

        return { hour, minute };
    }

    function getTrainForRow(trainRows, rowIndex) {
        if (Array.isArray(trainRows)) {
            const row = trainRows[rowIndex];
            if (!row || typeof row !== "object") return null;
            return row.train ?? row.data ?? row;
        }

        if (trainRows && typeof trainRows === "object") {
            const rowNames = ["upper", "lower", "third"];
            const row = trainRows[rowIndex] ?? trainRows[rowNames[rowIndex]];

            if (!row || typeof row !== "object") return null;
            return row.train ?? row.data ?? row;
        }

        return null;
    }

    function getActivePatternId(display, train) {
        const patterns = Array.isArray(display.overlayPatterns)
            ? display.overlayPatterns
            : [];

        if (!patterns.length) return null;

        for (const pattern of patterns.slice(1)) {
            if (
                pattern.conditionField &&
                hasValue(getField(train, pattern.conditionField))
            ) {
                return pattern.id;
            }
        }

        return patterns[0].id;
    }

    function resolvePlacedItem(placed, train, display) {
        if (!placed || !train) return null;

        if (placed.conditionField) {
            const present = hasValue(getField(train, placed.conditionField));
            const mode = placed.conditionMode || "present";

            if (mode === "missing" ? present : !present) return null;
        }

        const options = Array.isArray(placed.itemOptions) && placed.itemOptions.length > 1
            ? placed.itemOptions
            : [placed.item];

        for (const item of options) {
            const value = getField(train, item);

            if (!hasValue(value)) continue;

            let data = null;
            let time = null;

            if (item === "time") {
                time = parseTrainTime(value);
                if (!time) continue;
            } else {
                data = findCatalogEntry(item, value);

                if (!data) continue;
            }

            const widthUnits = item === "approach"
                ? Number(display.width) || departureBoardFrameWidth
                : Number(placed.itemWidths?.[item] ?? placed.widthUnits) || 1;

            return {
                ...placed,
                item,
                data,
                time,
                widthUnits
            };
        }

        return null;
    }

    function resolveDisplayItems(display, trainRows) {
        if (!display || !Array.isArray(display.placedItems)) return [];

        const result = [];

        for (const placed of display.placedItems) {
            const rowIndex = Number(placed.y);

            if (!Number.isInteger(rowIndex) || rowIndex < 0) continue;

            const train = getTrainForRow(trainRows, rowIndex);
            if (!train) continue;

            const activePatternId = getActivePatternId(display, train);

            if (
                activePatternId !== null &&
                placed.overlayGroup &&
                placed.overlayGroup !== activePatternId
            ) {
                continue;
            }

            const resolved = resolvePlacedItem(placed, train, display);
            if (resolved) result.push(resolved);
        }

        return result;
    }

    function selectRecord(records, idOrIndex, label) {
        if (!Array.isArray(records) || !records.length) {
            throw new Error(label + "がJSONにありません。");
        }

        if (idOrIndex === undefined || idOrIndex === null || idOrIndex === "") {
            return records[0];
        }

        const matched = records.find(record =>
            String(record.id) === String(idOrIndex) ||
            String(record.name) === String(idOrIndex)
        );

        if (matched) return matched;

        const index = Number(idOrIndex);

        if (Number.isInteger(index) && index >= 0 && index < records.length) {
            return records[index];
        }

        throw new Error(label + "「" + idOrIndex + "」が見つかりません。");
    }

    function applyStationLayout(layout, platformIdOrIndex, displayIdOrIndex, trainRows) {
        if (!layout || typeof layout !== "object" || !Array.isArray(layout.platforms)) {
            throw new Error("駅レイアウトJSONの形式が正しくありません。");
        }

        const platform = selectRecord(layout.platforms, platformIdOrIndex, "番線");
        const display = selectRecord(platform.displays, displayIdOrIndex, "表示");

        const width = Number(display.width);
        const height = Number(display.height);

        if (
            !Number.isInteger(width) || width < 8 || width > 27 ||
            !Number.isInteger(height) || height < 1 || height > 3 ||
            !Array.isArray(display.placedItems)
        ) {
            throw new Error("表示枠の幅・段数・配置データが正しくありません。");
        }

        const previousFrame = stationLayoutContext?.previousFrame || {
            width: departureBoardFrameWidth,
            height: departureBoardFrameHeight
        };

        stationLayoutContext = {
            layout,
            platform,
            display,
            trainRows: trainRows || [],
            previousFrame
        };

        departureBoardFrameWidth = width;
        departureBoardFrameHeight = height;

        const widthInput = document.getElementById("departureBoardFrameWidth");
        const heightInput = document.getElementById("departureBoardFrameHeight");

        if (widthInput) widthInput.value = String(width);
        if (heightInput) heightInput.value = String(height);

        if (typeof resizeDepartureBoardCanvasForActiveDisplay === "function") {
            resizeDepartureBoardCanvasForActiveDisplay();
        }

        renderDepartureBoard();

        return { platform, display };
    }

    async function loadStationLayout(source, platformIdOrIndex, displayIdOrIndex, trainRows = []) {
        let layout = source;

        if (typeof source === "string") {
            const response = await fetch(source);

            if (!response.ok) {
                throw new Error("駅レイアウトJSONを読み込めませんでした: " + response.status);
            }

            layout = await response.json();
        }

        const platform = selectRecord(layout?.platforms, platformIdOrIndex, "番線");
        const display = selectRecord(platform.displays, displayIdOrIndex, "表示");
        const itemKeys = new Set();

        for (const placed of display.placedItems || []) {
            if (Array.isArray(placed.itemOptions) && placed.itemOptions.length > 1) {
                placed.itemOptions.forEach(key => itemKeys.add(key));
            } else if (placed.item) {
                itemKeys.add(placed.item);
            }
        }

        await Promise.all([...itemKeys].map(async item => {
            if (
                departureBoardCategoryPaths[item] &&
                !Array.isArray(departureBoardCatalog[item])
            ) {
                await loadDepartureBoardCategory(item);
            }
        }));

        return applyStationLayout(
            layout,
            platformIdOrIndex,
            displayIdOrIndex,
            trainRows
        );
    }

    function updateTrainRows(trainRows) {
        if (!stationLayoutContext) {
            throw new Error("先に駅レイアウトJSONを読み込んでください。");
        }

        stationLayoutContext.trainRows = trainRows;
        renderDepartureBoard();
    }

    function clearStationLayout() {
        if (!stationLayoutContext) return;

        const previousFrame = stationLayoutContext.previousFrame;
        stationLayoutContext = null;

        departureBoardFrameWidth = previousFrame.width;
        departureBoardFrameHeight = previousFrame.height;

        const widthInput = document.getElementById("departureBoardFrameWidth");
        const heightInput = document.getElementById("departureBoardFrameHeight");

        if (widthInput) widthInput.value = String(departureBoardFrameWidth);
        if (heightInput) heightInput.value = String(departureBoardFrameHeight);

        if (typeof resizeDepartureBoardCanvasForActiveDisplay === "function") {
            resizeDepartureBoardCanvasForActiveDisplay();
        }

        renderDepartureBoard();
    }

    renderDepartureBoard = function (...args) {
        if (!stationLayoutContext) {
            return originalRenderDepartureBoard.apply(this, args);
        }

        const previousPlacedItems = departureBoardPlacedItems;

        departureBoardPlacedItems = resolveDisplayItems(
            stationLayoutContext.display,
            stationLayoutContext.trainRows
        );

        try {
            return originalRenderDepartureBoard.apply(this, args);
        } finally {
            departureBoardPlacedItems = previousPlacedItems;
        }
    };

    getDepartureBoardPlacedItemLanguage = function (placed, display) {
        return originalGetPlacedItemLanguage.call(
            this,
            placed,
            stationLayoutContext?.display || display
        );
    };

    window.loadDepartureBoardStationLayout = loadStationLayout;
    window.setDepartureBoardStationLayout = applyStationLayout;
    window.updateDepartureBoardStationTrainRows = updateTrainRows;
    window.clearDepartureBoardStationLayout = clearStationLayout;
})();