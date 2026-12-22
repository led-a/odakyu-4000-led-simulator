let vehicles = [];
let selectedVehicle = null;
let config = null;

async function loadVehicles() {
    try {
        const response = await fetch("vehicles/vehicles.json");
        vehicles = await response.json();
    } catch (e) {
        console.error("車両一覧の読み込み失敗:", e);
    }
}

function createVehicleButtons() {
    const container = document.getElementById("vehicleSelect");
    if (!container) return;

    container.innerHTML = "";

    if (!Array.isArray(vehicles)) return;

    vehicles.forEach(vehicle => {
        const btn = document.createElement("button");
        const span = document.createElement("span");
        span.textContent = vehicle.name || vehicle.id || "車両";

        const description = document.createElement("small");
        description.className = "vehicleDescription";
        description.textContent = vehicle.description || "";

        const textContainer = document.createElement("div");
        textContainer.className = "vehicleText";

        textContainer.append(span, description);

        btn.append(textContainer);

        btn.addEventListener("click", async () => {
            await selectVehicle(vehicle);
        });
        container.appendChild(btn);
    });
}

async function loadConfig() {
    if (!selectedVehicle || !selectedVehicle.config) return;
    const response = await fetch(selectedVehicle.config);
    config = await response.json();
}

async function selectVehicle(vehicle) {
    try {
        const simulator = document.getElementById("simulator");
        if (!simulator) {
            console.error("シミュレーターが見つかりません");
            return;
        }

        if (simulator.dataset.loadingVehicle === "true") return;
        simulator.dataset.loadingVehicle = "true";

        document.body.classList.add("simulatorMode");
        selectedVehicle = vehicle;

        try {
            simulator.hidden = false;

            await loadConfig();

            if (config && config.hasScroll) {
                await loadFont();
            }

            await startVehicle();

            if (typeof setExplanation === "function") {
                setExplanation();
            }

            if (config && config.setSwitchingTime) {
                const jaInput = document.querySelector("#jaTime input");
                const enInput = document.querySelector("#enTime input");
                const infoInput = document.querySelector("#infoTime input");
                const carInput = document.querySelector("#carNumberTime input");

                if (jaInput && config.jaTime !== undefined) {
                    jaInput.value = config.jaTime;
                }
                if (enInput && config.enTime !== undefined) {
                    enInput.value = config.enTime;
                }
                if (infoInput && config.infoTime !== undefined) {
                    infoInput.value = config.infoTime;
                }
                if (carInput && config.carNumberTime !== undefined) {
                    carInput.value = config.carNumberTime;
                }
            }

            if (typeof setReferenceSite === "function") {
                setReferenceSite();
            }

            if (typeof triggerAutoTransfer === "function") {
                triggerAutoTransfer();
            }
            
        } finally {
            delete simulator.dataset.loadingVehicle;
        }
    } catch (error) {
        console.error("車両選択エラー:", error);

        if (typeof mobileLog === "function") {
            mobileLog("[車両選択エラー]");
            mobileLog("名前:", error?.name);
            mobileLog("メッセージ:", error?.message);
            mobileLog("スタック:", error?.stack);
            mobileLog("エラー全体:", error);
        }

        alert(
            "車両データの読み込みに失敗しました: " +
            (error?.message || error)
        );
    }
}


async function initVehicles() {
    await loadVehicles();

    if (!Array.isArray(vehicles) || vehicles.length === 0) {
        throw new Error("vehicles/vehicles.json に車両が登録されていません。");
    }

    // このリポジトリには車両選択画面がないため、登録済みの車両を直接起動する。
    await selectVehicle(vehicles[0]);
}


function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function showScreenSmoothly(showElement, hideElement, onComplete) {
    return new Promise(resolve => {
        if (!showElement || !hideElement) {
            if (typeof onComplete === "function") {
                onComplete();
            }
            resolve();
            return;
        }

        const duration = 400;
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        showElement.classList.remove(
            "screen-transition-in",
            "screen-transition-out"
        );

        hideElement.classList.remove(
            "screen-transition-in",
            "screen-transition-out"
        );

        if (reducedMotion) {
            hideElement.hidden = true;
            showElement.hidden = false;

            if (typeof onComplete === "function") {
                onComplete();
            }

            resolve();
            return;
        }

        let finished = false;
        let fallbackTimer = null;
        let cleanupTimer = null;

        const cleanupShowAnimation = event => {
            if (
                event &&
                (
                    event.target !== showElement ||
                    event.animationName !== "screenFadeIn"
                )
            ) {
                return;
            }

            showElement.removeEventListener(
                "animationend",
                cleanupShowAnimation
            );

            if (cleanupTimer !== null) {
                clearTimeout(cleanupTimer);
                cleanupTimer = null;
            }

            showElement.classList.remove("screen-transition-in");
        };

        const finish = () => {
            if (finished) return;
            finished = true;

            if (fallbackTimer !== null) {
                clearTimeout(fallbackTimer);
                fallbackTimer = null;
            }

            hideElement.removeEventListener(
                "transitionend",
                onTransitionEnd
            );

            hideElement.hidden = true;

            hideElement.classList.remove(
                "screen-transition-in",
                "screen-transition-out"
            );

            showElement.classList.remove(
                "screen-transition-in",
                "screen-transition-out"
            );

            showElement.hidden = false;

            void showElement.offsetWidth;

            showElement.addEventListener(
                "animationend",
                cleanupShowAnimation
            );

            showElement.classList.add("screen-transition-in");

            cleanupTimer = setTimeout(() => {
                cleanupShowAnimation();
            }, duration + 100);

            if (typeof onComplete === "function") {
                onComplete();
            }

            resolve();
        };

        const onTransitionEnd = event => {
            if (event.target !== hideElement) return;
            if (event.propertyName !== "opacity") return;

            finish();
        };

        hideElement.addEventListener(
            "transitionend",
            onTransitionEnd
        );

        void hideElement.offsetWidth;

        hideElement.classList.add("screen-transition-out");

        fallbackTimer = setTimeout(() => {
            finish();
        }, duration + 100);
    });
}


function showLoading() {
    const loading = document.getElementById("loading");
    if (!loading) return;

    loading.hidden = false;
    loading.classList.remove("loading-visible");

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            loading.classList.add("loading-visible");
        });
    });
}

function hideLoading() {
    const loading = document.getElementById("loading");
    if (!loading || loading.hidden) return;

    loading.classList.remove("loading-visible");

    let finished = false;
    let timeoutId;

    const finish = () => {
        if (finished) return;
        finished = true;

        clearTimeout(timeoutId);
        loading.removeEventListener("transitionend", onTransitionEnd);
        loading.hidden = true;
    };

    const onTransitionEnd = event => {
        if (
            event.target === loading &&
            event.propertyName === "opacity"
        ) {
            finish();
        }
    };

    loading.addEventListener("transitionend", onTransitionEnd);
    timeoutId = setTimeout(finish, 350);
}


window.loadConfig = loadConfig;
window.selectVehicle = selectVehicle;
window.initVehicles = initVehicles;

// script.js など全スクリプトの読み込み完了後に初期化する。
// HTMLに車両選択画面は存在しないため、選択画面の生成処理は呼び出さない。
window.vehiclesReady = new Promise((resolve, reject) => {
    const start = () => {
        initVehicles().then(resolve).catch(error => {
            console.error("シミュレーター初期化エラー:", error);
            if (typeof mobileLog === "function") {
                mobileLog("[シミュレーター初期化エラー]", error);
            }
            reject(error);
        });
    };

    if (document.readyState === "complete") {
        start();
    } else {
        window.addEventListener("load", start, { once: true });
    }
});

async function startVehicle() {
    clearInterval(scrollTimer);
    scrollTimer = null;

    clickStartScrollBtn = false;
    scrollId = null;

    showLoading();

    try {
        await loadLed();

        ledsize = config.ledSize;
        ledgap = config.ledGap;
        pitch = ledsize + ledgap;
        pitchY = ledsize * 0.9 + ledgap;
        radius = ledsize / 2;
        sizeLed.width = config.ledWidth * pitch;

        if (config.ledShape === "circle") {
            sizeLed.height = config.ledHeight * pitch;
        }
        if (config.ledShape === "rectangle") {
            sizeLed.height = config.ledHeight * pitchY;
        }

        cacheCanvas.width = sizeLed.width;
        cacheCanvas.height = sizeLed.height;
        slideTransitionCanvas.width = sizeLed.width;
        slideTransitionCanvas.height = sizeLed.height;

        if (config.hasType) {
            const typeCategory = getCategory("type");

            // 実際に使用する表示モードの日本語データが null の種別は除外する。
            const isTypeDataAvailable = item => {
                const view = isTypeFullScreen(item) ? "full" : "normal";
                return item.view?.[view]?.ja?.data != null;
            };

            const eligibleGroups = (typeCategory.groups || [])
                .map(group => ({
                    ...group,
                    items: group.items.filter(isTypeDataAvailable)
                }))
                .filter(group => group.items.length > 0);

            const eligibleItems = (typeCategory.items || [])
                .filter(isTypeDataAvailable);

            do {
                if (config.typeDistinction) {
                    const randomIndexGroups = Math.floor(Math.random() * eligibleGroups.length);
                    const groups = eligibleGroups[randomIndexGroups];
                    const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                    typeId = groups.items[randomIndexItems].id;
                } else {
                    const randomIndex = Math.floor(Math.random() * eligibleItems.length);
                    typeId = eligibleItems[randomIndex].id;
                }
            } while (
                typeId === "null_type" &&
                (
                    config.typeDistinction
                        ? eligibleGroups.some(group => group.items.some(item => item.id !== "null_type"))
                        : eligibleItems.some(item => item.id !== "null_type")
                )
            );

            if (selectedVehicle.name === "E233系0番台") {
                const randomIndex = Math.floor(Math.random() * 9) + 1;
                if (randomIndex === 1) {
                    typeId = null;
                }
            }

            if (config.hasTypeScroll) {
                const typeData = getItem("type", typeId);
                const nullType = getItem("type", "null_type");
                let view;
                if (isTypeFullScreen(typeData)) {
                    view = "full";
                } else {
                    view = "normal";
                }

                const typeJaWidth = typeData.view?.[view]?.ja?.width;
                const typeEnWidth = typeData.view?.[view]?.en?.width;
                const nullTypeJaWidth = nullType.view?.[view]?.ja?.width;
                const nullTypeEnWidth = nullType.view?.[view]?.en?.width ?? nullType.view?.[view]?.ja?.width;

                typeScroll = typeJaWidth !== nullTypeJaWidth || typeEnWidth !== nullTypeEnWidth;

                if (typeJaWidth !== nullTypeJaWidth) {
                    startTypeScroll("ja");
                } else {
                    stopTypeScroll("ja");
                }

                if (typeEnWidth !== nullTypeEnWidth) {
                    startTypeScroll("en");
                } else {
                    stopTypeScroll("en");
                }
            }

            const typeLabel = document.getElementById("type");
            if (typeId != null) {
                const typeName = getName("type", typeId);
                typeLabel.textContent = "種別:" + typeName;
            } else {
                typeLabel.textContent = "種別:なし";
            }
        }

        if (config.hasDestination) {
            const destinationCategory = getCategory("destination");

            // 通常表示で日本語データが null の行先はランダム候補から除外する。
            const eligibleGroups = destinationCategory.groups
                .map(group => ({
                    ...group,
                    items: group.items.filter(item => item.view?.normal?.ja?.data != null)
                }))
                .filter(group => group.items.length > 0);
            const eligibleItems = eligibleGroups.flatMap(group => group.items);

            if (config.destinationDistinction) {
                const randomIndexGroups = Math.floor(Math.random() * eligibleGroups.length);
                const groups = eligibleGroups[randomIndexGroups];
                const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                destinationId = groups.items[randomIndexItems].id;
            } else {
                const randomIndex = Math.floor(Math.random() * eligibleItems.length);
                destinationId = eligibleItems[randomIndex].id;
            }

            // null_destination は、他に選択可能な行先がある場合は選ばない。
            if (destinationId === "null_destination") {
                const otherItems = eligibleItems.filter(item => item.id !== "null_destination");
                if (otherItems.length > 0) {
                    if (config.destinationDistinction) {
                        const otherGroups = eligibleGroups
                            .map(group => ({
                                ...group,
                                items: group.items.filter(item => item.id !== "null_destination")
                            }))
                            .filter(group => group.items.length > 0);
                        const randomIndexGroups = Math.floor(Math.random() * otherGroups.length);
                        const groups = otherGroups[randomIndexGroups];
                        const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                        destinationId = groups.items[randomIndexItems].id;
                    } else {
                        const randomIndex = Math.floor(Math.random() * otherItems.length);
                        destinationId = otherItems[randomIndex].id;
                    }
                }
            }

            if (typeId != null) {
                const type = getItem("type", typeId);
                const typeHasFull = !!type.view?.full;
                if (typeHasFull) {
                    const randomIndex = Math.floor(Math.random() * 9) + 1;
                    if (randomIndex === 1) {
                        destinationId = null;
                    }
                }
            }

            if (config.hasDestinationScroll) {
                const destinationData =
                    destinationId != null
                        ? getItem("destination", destinationId)
                        : null;
                const nullDestination = getItem("destination", "null_destination");

                if (!destinationData?.view || !nullDestination?.view) {
                    destinationScroll = false;
                    stopDestinationScroll("ja");
                    stopDestinationScroll("en");
                } else {
                    const view = isDestinationFullScreen(destinationData) ? "full" : "normal";
                    const destinationJaWidth = destinationData.view?.[view]?.ja?.width;
                    const destinationEnWidth = destinationData.view?.[view]?.en?.width;
                    const nullDestinationJaWidth = nullDestination.view?.[view]?.ja?.width;
                    const nullDestinationEnWidth =
                        nullDestination.view?.[view]?.en?.width ??
                        nullDestination.view?.[view]?.ja?.width;

                    destinationScroll =
                        destinationJaWidth !== nullDestinationJaWidth ||
                        destinationEnWidth !== nullDestinationEnWidth;

                    if (destinationJaWidth !== nullDestinationJaWidth) {
                        startDestinationScroll("ja");
                    } else {
                        stopDestinationScroll("ja");
                    }

                    if (destinationEnWidth !== nullDestinationEnWidth) {
                        startDestinationScroll("en");
                    } else {
                        stopDestinationScroll("en");
                    }
                }
            }

            const destinationLabel = document.getElementById("destination");
            if (destinationId != null) {
                const destinationName = getName("destination", destinationId);
                destinationLabel.textContent = "行先:" + destinationName;
            } else {
                destinationLabel.textContent = "行先:なし";
            }
            if (config.hasTypeScroll && typeId != null) {
                const typeData = getItem("type", typeId);
                const nullType = getItem("type", "null_type");
                let view;
                if (isTypeFullScreen(typeData)) {
                    view = "full";
                } else {
                    view = "normal";
                }

                const typeJaWidth = typeData.view?.[view]?.ja?.width;
                const typeEnWidth = typeData.view?.[view]?.en?.width;
                const nullTypeJaWidth = nullType.view?.[view]?.ja?.width;
                const nullTypeEnWidth = nullType.view?.[view]?.en?.width ?? nullType.view?.[view]?.ja?.width;

                typeScroll = typeJaWidth !== nullTypeJaWidth || typeEnWidth !== nullTypeEnWidth;

                if (typeJaWidth !== nullTypeJaWidth) {
                    startTypeScroll("ja");
                } else {
                    stopTypeScroll("ja");
                }

                if (typeEnWidth !== nullTypeEnWidth) {
                    startTypeScroll("en");
                } else {
                    stopTypeScroll("en");
                }
            }

        }

        if (config.hasCarNumber) {
            if (destinationId != null || config.hasCarNumberSmall) {
                const carNumberCategory = getCategory("carNumber");
                do {
                    if (config.carNumberDistinction) {
                        const randomIndexGroups = Math.floor(Math.random() * carNumberCategory.groups.length);
                        const groups = carNumberCategory.groups[randomIndexGroups];
                        const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                        carNumberId = groups.items[randomIndexItems].id;
                    } else {
                        const randomIndex = Math.floor(Math.random() * carNumberCategory.items.length);
                        carNumberId = carNumberCategory.items[randomIndex].id;
                    }
                } while (
                    carNumberId === "null_carNumber" &&
                    (
                        config.carNumberDistinction
                            ? carNumberCategory.groups.some(group => group.items.some(item => item.id !== "null_carNumber"))
                            : carNumberCategory.items.some(item => item.id !== "null_carNumber")
                    )
                );
            }

            if (!config.hasCarNumberSmall) {
                const randomIndex = Math.floor(Math.random() * 9) + 1;
                if (randomIndex === 1) {
                    carNumberId = null;
                }
            }

            const carNumberLabel = document.getElementById("carNumber");
            if (carNumberId != null) {
                const carNumberName = getName("carNumber", carNumberId);
                if (selectedVehicle.id != "keio1000") {
                    carNumberLabel.textContent = "号車:" + carNumberName;
                } else {
                    carNumberLabel.textContent = "案内3:" + carNumberName;
                }
            } else {
                if (selectedVehicle.id != "keio1000") {
                    carNumberLabel.textContent = "号車:なし";
                } else {
                    carNumberLabel.textContent = "案内3:なし";
                }
            }
        }

        if (config.hasInformation) {
            if (destinationId != null) {
                const informationCategory = getCategory("information");
                do {
                    if (config.informationDistinction) {
                        const randomIndexGroups = Math.floor(Math.random() * informationCategory.groups.length);
                        const groups = informationCategory.groups[randomIndexGroups];
                        const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                        informationId = groups.items[randomIndexItems].id;
                    } else {
                        const randomIndex = Math.floor(Math.random() * informationCategory.items.length);
                        informationId = informationCategory.items[randomIndex].id;
                    }
                } while (
                    informationId === "null_information" &&
                    (
                        config.informationDistinction
                            ? informationCategory.groups.some(group => group.items.some(item => item.id !== "null_information"))
                            : informationCategory.items.some(item => item.id !== "null_information")
                    )
                );
            }

            const randomIndex = Math.floor(Math.random() * 9) + 1;
            if (randomIndex === 1) {
                informationId = null;
            }

            const informationLabel = document.getElementById("information");
            if (informationId != null) {
                const informationName = getName("information", informationId);
                informationLabel.textContent = "案内:" + informationName;
            } else {
                informationLabel.textContent = "案内:なし";
            }
        }

        if (config.hasInformation2) {
            if (destinationId != null) {
                const information2Category = getCategory("information2");
                do {
                    if (config.information2Distinction) {
                        const randomIndexGroups = Math.floor(Math.random() * information2Category.groups.length);
                        const groups = information2Category.groups[randomIndexGroups];
                        const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                        information2Id = groups.items[randomIndexItems].id;
                    } else {
                        const randomIndex = Math.floor(Math.random() * information2Category.items.length);
                        information2Id = information2Category.items[randomIndex].id;
                    }
                } while (
                    information2Id === "null_information2" &&
                    (
                        config.information2Distinction
                            ? information2Category.groups.some(group => group.items.some(item => item.id !== "null_information2"))
                            : information2Category.items.some(item => item.id !== "null_information2")
                    )
                );
            }

            const randomIndex = Math.floor(Math.random() * 9) + 1;
            if (randomIndex === 1) {
                information2Id = null;
            }

            const information2Label = document.getElementById("information2");
            if (information2Id != null) {
                const information2Name = getName("information2", information2Id);
                information2Label.textContent = "案内2:" + information2Name;
            } else {
                information2Label.textContent = "案内2:なし";
            }
        }

        if (config.hasNext) {
            if (destinationId != null) {
                const nextCategory = getCategory("next");
                do {
                    if (config.nextModeDistinction) {
                        const randomIndexGroups = Math.floor(Math.random() * nextCategory.groups.length);
                        const groups = nextCategory.groups[randomIndexGroups];
                        const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                        nextId = groups.items[randomIndexItems].id;
                    } else {
                        const randomIndex = Math.floor(Math.random() * nextCategory.items.length);
                        nextId = nextCategory.items[randomIndex].id;
                    }
                } while (
                    nextId === "null_next" &&
                    (
                        config.nextModeDistinction
                            ? nextCategory.groups.some(group => group.items.some(item => item.id !== "null_next"))
                            : nextCategory.items.some(item => item.id !== "null_next")
                    )
                );
            }

            const randomIndex = Math.floor(Math.random() * 9) + 1;
            if (randomIndex === 1) {
                nextId = null;
            }

            const nextLabel = document.getElementById("nextMode");
            if (nextId != null) {
                const nextName = getName("next", nextId);
                nextLabel.textContent = "次駅:" + nextName;
            } else {
                nextLabel.textContent = "次駅:なし";
            }
        }

        if (config.hasLine) {
            if (destinationId != null) {
                const lineCategory = getCategory("line");
                do {
                    if (config.lineDistinction) {
                        const randomIndexGroups = Math.floor(Math.random() * lineCategory.groups.length);
                        const groups = lineCategory.groups[randomIndexGroups];
                        const randomIndexItems = Math.floor(Math.random() * groups.items.length);
                        lineId = groups.items[randomIndexItems].id;
                    } else {
                        const randomIndex = Math.floor(Math.random() * lineCategory.items.length);
                        lineId = lineCategory.items[randomIndex].id;
                    }
                } while (
                    lineId === "null_line" &&
                    (
                        config.lineDistinction
                            ? lineCategory.groups.some(group => group.items.some(item => item.id !== "null_line"))
                            : lineCategory.items.some(item => item.id !== "null_line")
                    )
                );
            }

            const randomIndex = Math.floor(Math.random() * 9) + 1;
            if (randomIndex === 1) {
                lineId = null;
            }

            const lineLabel = document.getElementById("line");
            if (lineId != null) {
                const lineName = getName("line", lineId);
                lineLabel.textContent = "路線名:" + lineName;
            } else {
                lineLabel.textContent = "路線名:なし";
            }
        }
        if (config.setSwitchingTime) {
            setTimeSetting();
        }

        // 元のLED-Simulatorと同じく、初期状態の決定後に各ボタンを生成する。
        setupVehicleUI();

        resizeLed();
        startRenderLoop();
    } finally {
        hideLoading();
    }
}

async function loadLed() {
    let response = await fetch(selectedVehicle.config);
    config = await response.json();

    response = await fetch(selectedVehicle.led);
    jsonData = await response.json();

    response = await fetch(selectedVehicle.site);
    siteData = await response.json();

    if (!jsonData?.categories) {
        console.error("JSONが壊れてる");
        return;
    }
}

async function loadFont() {
    const response = await fetch(selectedVehicle.font);
    fontData = await response.json();
}
