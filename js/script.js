(function () {
    const errorBox = document.createElement("pre");

    Object.assign(errorBox.style, {
        position: "fixed",
        bottom: "10px",
        left: "10px",
        right: "10px",
        maxHeight: "40vh",
        overflowY: "auto",
        padding: "12px",
        background: "#300",
        color: "#fff",
        border: "2px solid #f44",
        borderRadius: "8px",
        zIndex: "999999",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        fontSize: "12px",
        display: "none"
    });

    function attachErrorBox() {
        if (!errorBox.isConnected && document.body) {
            document.body.appendChild(errorBox);
        }
    }

    if (document.body) {
        attachErrorBox();
    } else {
        document.addEventListener("DOMContentLoaded", attachErrorBox, {
            once: true
        });
    }

    function showError(message) {
        attachErrorBox();

        errorBox.style.display = "block";
        errorBox.textContent += message + "\n\n";
        errorBox.scrollTop = errorBox.scrollHeight;
    }

    window.mobileLog = (...args) => console.log(...args);

    window.addEventListener("error", event => {
        if (event instanceof ErrorEvent) {
            const message =
                `[JavaScriptエラー]\n` +
                `メッセージ: ${event.message}\n` +
                `ファイル: ${event.filename || "(不明)"}\n` +
                `行: ${event.lineno || "(不明)"}, ` +
                `列: ${event.colno || "(不明)"}\n` +
                `スタック:\n${event.error?.stack || "(取得できません)"}`;

            showError(message);

            mobileLog(message);

        } else {
            const message =
                `[リソース読み込みエラー]\n` +
                `対象: ${event.target?.src || event.target?.href || "(不明)"}`;

            showError(message);
            mobileLog(message);
        }
    }, true);

    window.addEventListener("unhandledrejection", event => {
        const reason = event.reason;

        const message =
            `[未処理の非同期エラー]\n` +
            `メッセージ: ${reason?.message || String(reason)}\n` +
            `スタック:\n${reason?.stack || "(取得できません)"}`;

        showError(message);

        mobileLog(message);
    });

})();

function resizeLed() {
    if (!config) return;
    const main = document.querySelector("main");

    const maxWidth = main.clientWidth - 40;
    const canvasWidth = sizeLed.width;
    const scale = Math.min(1, maxWidth / canvasWidth);

    sizeLed.style.width = sizeLed.width * scale + "px";
    sizeLed.style.height = sizeLed.height * scale + "px";
}

async function loadConfig() {
    const response = await fetch(selectedVehicle.config);
    config = await response.json();
}

function startRenderLoop() {
    if (destinationCycleActive) {
        destinationCycleActive = false;
        stopScroll();
    }
    if (renderTimer !== null) {
        clearTimeout(renderTimer);
        renderTimer = null;
    }

    if (verticalSlideAnimationId !== null) {
        cancelAnimationFrame(verticalSlideAnimationId);
        verticalSlideAnimationId = null;
        isVerticalSliding = false;
    }

    if (typeof isVerticalSlideEnabled === "function" && isVerticalSlideEnabled() && cacheCanvas.width > 0) {
        const fromCanvas = document.createElement("canvas");
        fromCanvas.width = cacheCanvas.width;
        fromCanvas.height = cacheCanvas.height;
        fromCanvas.getContext("2d").drawImage(cacheCanvas, 0, 0);

        frame = 0;
        buildSceneList();
        buildTypeSceneList();
        scene = 0;
        typeScene = 0;
        applyScene();
        applyTypeScene();

        render();

        const checkbox = document.getElementById("verticalSlideCheck");
        const checkbox2 = document.getElementById("verticalSlideCheck2");

        if (checkbox.checked) {
            startVerticalSlideAnimation(fromCanvas, cacheCanvas, () => {
                if (renderTimer === null) {
                    frame = 1;
                    renderTimer = setTimeout(nextScene, getSceneInterval());
                }
            });
        } else if (checkbox2.checked) {
            startVerticalSlideAnimation2(fromCanvas, cacheCanvas, () => {
                if (renderTimer === null) {
                    frame = 1;
                    renderTimer = setTimeout(nextScene, getSceneInterval());
                }
            });
        }
    } else {
        frame = 0;
        nextScene();
    }
}

function buildSceneList() {

    sceneList = [];
    const type = getItem("type", typeId);

    if (!config.type_destination_changed) {
        if (information2Id != null) {
            if (config.information2Position === "next") {
                if (config.information2Ahead) {
                    sceneList.push({
                        lang: "ja",
                        information: "information2_next",
                        next: false
                    });
                }
            }
        }
        
        if (informationId != null) {
            if (config.informationPosition === "next") {
                if (config.informationAhead) {
                    sceneList.push({
                        lang: "ja",
                        information: "information_next",
                        next: false
                    });
                }
            }
        }

        if(nextId != null) {
            if (config.hasDestinationInformationCombined && informationId != null) {
                sceneList.push({
                    lang: "ja",
                    information: "destination_information",
                    next: true,
                });
            } else {
                sceneList.push({
                    lang: "ja",
                    information: "destination",
                    next: true,
                });
            }
        } else {
            if (!config.informationAhead) {
                if (destinationId != null) {
                    if (config.destinationPosition === "normal") {
                        sceneList.push({
                            lang: "ja",
                            information: "destination",
                            next: false,
                        });
                    }
                    if (config.destinationPosition === "next") {
                        sceneList.push({
                            lang: "ja",
                            information: "destination_next",
                            next: false,
                        });
                        if (config.isE259 && hasTypeInformation() && hasTypeInformation2()) {
                            sceneList.push({
                                lang: "ja",
                                information: "destination_next",
                                next: false,
                            });
                        }
                    }
                } else {
                    sceneList.push({
                        lang: "ja",
                        information: "destination",
                        next: false,
                    });
                }
            } else {
                if (informationId === null) {
                    sceneList.push({
                        lang: "ja",
                        information: "destination",
                        next: false,
                    });
                }
            }
        }

        if (informationId != null) {
            if (!config.hasDestinationInformationCombined) {
                if (config.informationAhead) {
                    if (hasEnglishInformation()) {
                        sceneList.push({
                            lang: "en",
                            information: "information_next",
                            next: false
                        });
                    }
                }
            }
        }

        if (config.languageSwitching) {
            if (hasEnglishType()) {
                if (nextId != null) {
                    if (!config.nextJaOnly) {
                        if (informationId != null && config.hasDestinationInformationCombined) {
                            if (hasEnglishInformation()) {
                                sceneList.push({
                                    lang: "en",
                                    information: "destination_information",
                                    next: true
                                });
                            } else {
                                sceneList.push({
                                    lang: "en",
                                    information: "destination",
                                    next: true
                                });
                            }
                        } else {
                            sceneList.push({
                                lang: "en",
                                information: "destination",
                                next: true
                            });
                        }
                    }
                } else {
                    if (!config.destinationLanguageSwitching) {
                        if (informationId === null) {
                            sceneList.push({
                                lang: "en",
                                information: "destination",
                                next: false
                            });
                        } else {
                            sceneList.push({
                                lang: "en",
                                information: "information",
                                next: false
                            });
                        }
                    } else {
                        sceneList.push({
                            lang: "en",
                            information: "destination",
                            next: false
                        });
                    }
                }
            }
            if (typeId === null) {
                if (nextId != null) {
                    if (!config.nextJaOnly) {
                        if (informationId != null && config.hasDestinationInformationCombined) {
                            if (hasEnglishInformation()) {
                                sceneList.push({
                                    lang: "en",
                                    information: "destination_information",
                                    next: true
                                });
                            }
                        } else {
                            sceneList.push({
                                lang: "en",
                                information: "destination",
                                next: true
                            });
                        }
                    }
                } else {
                    if (destinationId != null) {
                        if (config.destinationPosition === "normal") {
                            sceneList.push({
                                lang: "en",
                                information: "destination",
                                next: false,
                            });
                        }
                        if (config.destinationPosition === "next") {
                            sceneList.push({
                                lang: "en",
                                information: "destination_next",
                                next: false,
                            });
                        }
                    } else {
                        sceneList.push({
                            lang: "en",
                            information: "destination",
                            next: false,
                        });
                    }
                }
            } else {
                if (!hasEnglishType()) {
                    if (nextId != null) {
                        if (!config.nextJaOnly) {
                            if (informationId != null && config.hasDestinationInformationCombined) {
                                if (hasEnglishInformation()) {
                                    sceneList.push({
                                        lang: "en",
                                        information: "destination_information",
                                        next: true
                                    });
                                }
                            } else {
                                sceneList.push({
                                    lang: "en",
                                    information: "destination",
                                    next: true
                                });
                            }
                        }
                    }
                }
            }
        } else {
            if (nextId != null || scrollId != null) {
                if (!config.nextJaOnly) {
                    if (informationId != null && config.hasDestinationInformationCombined) {
                        if (hasEnglishInformation()) {
                            sceneList.push({
                                lang: "en",
                                information: "destination_information",
                                next: true
                            });
                        }
                    } else {
                        sceneList.push({
                            lang: "en",
                            information: "destination",
                            next: true
                        });
                    }
                }
            }
        }

        if (config.destinationLanguageSwitching) {
            if (!config.languageSwitching) {
                if (hasEnglishDestination()) {
                    if (nextId === null) {
                        sceneList.push({
                            lang: "en",
                            information: "destination",
                            next: false
                        });
                    }
                }
            } else {
                if (!hasEnglishType()) {
                    if (nextId === null) {
                        if (config.hasScroll) {
                            if (scrollId === null) {
                                if (!config.nextJaOnly) {
                                    sceneList.push({
                                        lang: "en",
                                        information: "destination",
                                        next: true
                                    });
                                }
                            }
                        } else {
                            if ((!config.isE259 || type) && hasEnglishDestination()) {
                                sceneList.push({
                                    lang: "en",
                                    information: "destination",
                                    next: false
                                });
                            }
                        }
                    }
                }
            }
        }

        if (hasInformationDestination()) {
            if (nextId != null) {
                sceneList.push({
                    lang: "info",
                    information: "destination",
                    next: true
                });
            } else {
                sceneList.push({
                    lang: "info",
                    information: "destination",
                    next: false
                });
            }
        }

        if (config.carNumberAhead) {
            if (carNumberId != null) {
                if (config.hasCarNumberFull) {
                    if (nextId != null) {
                        sceneList.push({
                            lang: "ja",
                            information: "carNumber",
                            next: true
                        });
                    } else {
                        sceneList.push({
                            lang: "ja",
                            information: "carNumber",
                            next: false
                        });
                    }
                    if (hasEnglishCarNumber()) {
                        if (nextId != null) {
                            sceneList.push({
                                lang: "en",
                                information: "carNumber",
                                next: true
                            });
                        } else {
                            sceneList.push({
                                lang: "en",
                                information: "carNumber",
                                next: false
                            });
                        }
                    }
                }
                if (!isTypeFullScreen(type)) {
                    if (config.hasCarNumberNormal) {
                        if (nextId != null) {
                            sceneList.push({
                                lang: "ja",
                                information: "carNumber_destination",
                                next: true
                            });
                        } else {
                            sceneList.push({
                                lang: "ja",
                                information: "carNumber_destination",
                                next: false
                            });
                        }
                        if (hasEnglishCarNumber()) {
                            if (nextId != null) {
                                sceneList.push({
                                    lang: "en",
                                    information: "carNumber_destination",
                                    next: true
                                });
                            } else {
                                sceneList.push({
                                    lang: "en",
                                    information: "carNumber_destination",
                                    next: false
                                });
                            }
                        }
                    }
                }
            }
        }

        if (informationId != null && !config.hasDestinationInformationCombined) {
            if (config.informationPosition === "normal") {
                if (scrollId === null) {
                    if (nextId != null) {
                        if (!config.information_ja_en) {
                            if (information2Id === null) {
                                if (!config.informationNormalOnNext) {
                                    sceneList.push({
                                        lang: "ja",
                                        information: "information",
                                        next: true
                                    });
                                    if (config.informationLanguageSwitching) {
                                        sceneList.push({
                                            lang: "en",
                                            information: "information",
                                            next: true
                                        });
                                    }
                                } else {
                                    sceneList.push({
                                        lang: "ja",
                                        information: "information",
                                        next: false
                                    });
                                    if (config.informationLanguageSwitching) {
                                        sceneList.push({
                                            lang: "en",
                                            information: "information",
                                            next: false
                                        });
                                    }
                                }
                            } else {
                                if (config.hasInformationCombined) {
                                    sceneList.push({
                                        lang: "ja",
                                        information: "information_information2",
                                        next: false
                                    })
                                    if (config.informationLanguageSwitching) {
                                        sceneList.push({
                                            lang: "en",
                                            information: "information_information2",
                                            next: false
                                        });
                                    }
                                } else {
                                    if (!config.informationNormalOnNext) {
                                        sceneList.push({
                                            lang: "ja",
                                            information: "information",
                                            next: true
                                        });
                                        if (config.informationLanguageSwitching) {
                                            sceneList.push({
                                                lang: "en",
                                                information: "information",
                                                next: true
                                            });
                                        }
                                    } else {
                                        sceneList.push({
                                            lang: "ja",
                                            information: "information",
                                            next: false
                                        });
                                        if (config.informationLanguageSwitching) {
                                            sceneList.push({
                                                lang: "en",
                                                information: "information",
                                                next: false
                                            });
                                        }
                                    }
                                }
                            }
                        } else {
                            if (config.informationNormalOnNext) {
                                sceneList.push({
                                    lang: "ja_en",
                                    information: "information",
                                    next: true
                                });
                            } else {
                                sceneList.push({
                                    lang: "ja_en",
                                    information: "information",
                                    next: false
                                });
                            }
                        }
                    } else {
                        if (!config.information_ja_en) {
                            if (hasEnglishType()) {
                                if (!config.languageSwitching || config.languageSwitching && config.destinationLanguageSwitching) {
                                    sceneList.push({
                                        lang: "ja",
                                        information: "information",
                                        next: false
                                    });
                                    if (config.informationLanguageSwitching) {
                                        if (hasEnglishInformation()) {
                                            sceneList.push({
                                                lang: "en",
                                                information: "information",
                                                next: false
                                            });
                                        }
                                    }
                                }
                            } else {
                                sceneList.push({
                                    lang: "ja",
                                    information: "information",
                                    next: false
                                });
                                if (config.informationLanguageSwitching) {
                                    if (hasEnglishInformation()) {
                                        sceneList.push({
                                            lang: "en",
                                            information: "information",
                                            next: false
                                        });
                                    }
                                }
                            }
                        } else {
                            sceneList.push({
                                lang: "ja_en",
                                information: "information",
                                next: false
                            });
                        }
                    }
                } else {
                    const info = getItem ("information", informationId);
                    const hasInformationSmall1 = !!info.view.small1 || !!info.view.full_small1;
                    if (!hasInformationSmall1) {
                        sceneList.push({
                            lang: "ja",
                            information: "information",
                            next: false
                        });
                    } else {
                        sceneList.push({
                            lang: "ja",
                            information: "information_small1",
                            next: false
                        });
                        sceneList.push({
                            lang: "ja",
                            information: "information_small2",
                            next: false
                        });
                    }
                }
            }
            if (config.informationPosition === "next") {
                if (!config.informationAhead) {
                    sceneList.push({
                        lang: "ja",
                        information: "information_next",
                        next: false
                    });
                    if (config.informationLanguageSwitching) {
                        if (hasEnglishInformation()) {
                            sceneList.push({
                                lang: "en",
                                information: "information_next",
                                next: false
                            });
                        }
                    }
                }
            }
        }

        if (information2Id != null) {
            if (!config.information2Ahead) {
                if (scrollId === null) {
                    if (nextId != null) {
                        if (informationId != null) {
                            if (!config.informationNormalOnNext) {
                                if (!config.hasInformationCombined) {
                                    sceneList.push({
                                        lang: "ja",
                                        information: "information2",
                                        next: true
                                    });
                                }
                            } else {
                                if (!config.hasInformationCombined) {
                                    sceneList.push({
                                        lang: "ja",
                                        information: "information2",
                                        next: false
                                    });
                                }
                            }
                        } else {
                            if (!config.informationNormalOnNext) {
                                sceneList.push({
                                    lang: "ja",
                                    information: "information2",
                                    next: true
                                });
                            } else {
                                sceneList.push({
                                    lang: "ja",
                                    information: "information2",
                                    next: false
                                });
                            }
                        }
                    } else {
                        if (!config.informationNormalOnNext) {
                            sceneList.push({
                                lang: "ja",
                                information: "information2",
                                next: true
                            });
                        } else {
                            sceneList.push({
                                lang: "ja",
                                information: "information2",
                                next: false
                            });
                        }
                    }
                } else {
                    sceneList.push({
                        lang: "ja",
                        information: "information2",
                        next: true
                    });
                }
            }
        }

        if (lineId != null) {
            if (nextId != null) {
                sceneList.push({
                    lang: "ja",
                    information: "line",
                    next: true
                });
            } else {
                sceneList.push({
                    lang: "ja",
                    information: "line",
                    next: false
                });
            }
        }

        if (!config.carNumberAhead) {
            if (carNumberId != null) {
                if (config.hasCarNumberFull) {
                    if (nextId != null) {
                        sceneList.push({
                            lang: "ja",
                            information: "carNumber",
                            next: true
                        });
                    } else {
                        sceneList.push({
                            lang: "ja",
                            information: "carNumber",
                            next: false
                        });
                    }
                    if (hasEnglishCarNumber()) {
                        if (nextId != null) {
                            sceneList.push({
                                lang: "en",
                                information: "carNumber",
                                next: true
                            });
                        } else {
                            sceneList.push({
                                lang: "en",
                                information: "carNumber",
                                next: false
                            });
                        }
                    }
                }
                if (!isTypeFullScreen(type)) {
                    if (config.hasCarNumberNormal) {
                        if (nextId != null) {
                            sceneList.push({
                                lang: "ja",
                                information: "carNumber_destination",
                                next: true
                            });
                        } else {
                            sceneList.push({
                                lang: "ja",
                                information: "carNumber_destination",
                                next: false
                            });
                        }
                        if (hasEnglishCarNumber()) {
                            if (nextId != null) {
                                sceneList.push({
                                    lang: "en",
                                    information: "carNumber_destination",
                                    next: true
                                });
                            } else {
                                sceneList.push({
                                    lang: "en",
                                    information: "carNumber_destination",
                                    next: false
                                });
                            }
                        }
                    }
                }
            }
        }

        if (config.next_normal) {
            if (nextId != null) {
                sceneList.push({
                    lang: "ja",
                    information: "destination",
                    next: false
                });
                if (config.destinationLanguageSwitching) {
                    sceneList.push({
                        lang: "en",
                        information: "destination",
                        next: false
                    });
                }
            }
        }
    } else {
        if (typeId === null && destinationId === null) {
            sceneList.push({
                lang: "ja",
                information: "type",
                next: false
            });
        }
        if (typeId != null) {
            sceneList.push({
                lang: "ja",
                information: "type",
                next: false
            });
            if (hasEnglishType()) {
                sceneList.push({
                    lang: "en",
                    information: "type",
                    next: false
                });
            }
        }
        if (destinationId != null) {
            sceneList.push({
                lang: "ja",
                information: "destination",
                next: false
            });
            if (hasEnglishDestination()) {
                sceneList.push({
                    lang: "en",
                    information: "destination",
                    next: false
                });
            }
        }
    }
    if (config.hasAnimation && nexAnimation) {
        sceneList.push({
            lang: null,
            information: "animation",
            next: false
        });
    }
}

function applyScene() {
    const currentScene = sceneList[scene];

    if (!currentScene) {
        lang = "ja";
        informationMode = "destination";
        showNext = false;
        return;
    }

    lang = currentScene.lang ?? "ja";
    informationMode = currentScene.information || "destination";
    showNext = currentScene.next === true;
}

let typeTimer = null;

function buildTypeSceneList() {
    typeSceneList = [];
    typeSceneList.push({ typeInfo: null });
    if (hasTypeInformation()) {
        typeSceneList.push({ typeInfo: "information" });
    }
    if (hasTypeInformation2()) {
        typeSceneList.push({ typeInfo: "information2" });
    }
    if (nexAnimation) {
        typeSceneList.push({ typeInfo: "null" });
    }
}

function applyTypeScene() {
    typeMode = typeSceneList[typeScene].typeInfo;
}

function initSimulator() {
    if (renderTimer !== null) {
        clearInterval(renderTimer);
        renderTimer = null;
    }

    if (typeTimer !== null) {
        clearInterval(typeTimer);
        typeTimer = null;
    }

    if (config) {
        clearMatrix();
        drawMatrix(createEmptyMatrix());
    }

    const elementsToClear = [
        "typeButtons", "destinationButtons", "informationButtons", 
        "information2Buttons", "lineButtons", "nextModeButtons", "carNumberButtons"
    ];
    elementsToClear.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = "";
    });

    if (document.getElementById("type")) document.getElementById("type").textContent = "種別:なし";
    if (document.getElementById("destination")) document.getElementById("destination").textContent = "行先:なし";
    if (document.getElementById("information")) document.getElementById("information").textContent = "案内:なし";
    if (document.getElementById("information2")) document.getElementById("information2").textContent = "案内2:なし";
    if (document.getElementById("line")) document.getElementById("line").textContent = "路線名:なし";
    if (document.getElementById("nextMode")) document.getElementById("nextMode").textContent = "次駅:なし";
    if (document.getElementById("carNumber")) document.getElementById("carNumber").textContent = "号車:なし";

    typeId = null;
    destinationId = null;
    informationId = null;
    information2Id = null;
    lineId = null;
    carNumberId = null;
    nextId = null;
    sceneList = [];
    lang = "ja";
    scene = 0;
    selectedVehicle = null;
    displayMode = "normal";
    informationMode = "destination";
    langIndex = 0;
    languageSwitching = null;
}

window.addEventListener("resize", () => {
    requestResizeRender();
});

let lastRender = 0;
let resizeRequest = null;

function requestResizeRender() {
    if (resizeRequest) return;

    resizeRequest = requestAnimationFrame(() => {
        if (!ctx || !sizeLed) {

            resizeRequest = null;

            return;

        }


        resizeLed();
        const now = performance.now();
        if (now - lastRender > 16) {
            ctx.clearRect(0, 0, sizeLed.width, sizeLed.height);
            if (cacheCanvas) {
                ctx.drawImage(cacheCanvas, 0, 0);
            }
            lastRender = now;
        }
        resizeRequest = null;
    });
}

document.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("touchstart", () => {
        btn.classList.add("tap");
    });
    btn.addEventListener("touchend", () => {
        btn.classList.remove("tap");
    });
});

document.querySelectorAll(".numberInput").forEach((container) => {
    const input = container.querySelector("input");
    const minus = container.querySelector(".minus");
    const plus = container.querySelector(".plus");

    let startTimer = null;
    let repeatTimer = null;

    function startChanging(change) {
        change();
        startTimer = setTimeout(() => {
            repeatTimer = setInterval(() => {
                change();
            }, 60);
        }, 500);
    }

    function stopChanging() {
        clearTimeout(startTimer);
        clearInterval(repeatTimer);
        startTimer = null;
        repeatTimer = null;
    }

    plus?.addEventListener("pointerdown", () => {
        startChanging(() => input.stepUp());
    });

    minus?.addEventListener("pointerdown", () => {
        startChanging(() => input.stepDown());
    });

    document.addEventListener("pointerup", stopChanging);
    document.addEventListener("pointercancel", stopChanging);
});

function resetDestinationCycle() {
    if (destinationScrollTimer !== null) {
        clearTimeout(destinationScrollTimer);
        destinationScrollTimer = null;
    }

    if (destinationCycleSmallTimer !== null) {
        clearInterval(destinationCycleSmallTimer);
        destinationCycleSmallTimer = null;
    }

    if (renderTimer !== null) {
        clearTimeout(renderTimer);
        renderTimer = null;
    }

    destinationCycleActive = false;
    destinationCyclePhase = "normal";
    destinationCycleNormalScene = -1;
    destinationCycleInfoScene = -1;
    destinationCycleSmallMode = "destination";

    stopScroll();
}

function setExplanation() {
    if (config.hasExplanation) {
        document.getElementById("explanation").hidden = false;
    } else {
        document.getElementById("explanation").hidden = true;
    }
    const explanationLabel = document.getElementById("explanationLabel");
    const label = document.createElement("label");
    label.textContent = config.explanation;
    explanationLabel.appendChild(label);
}

function clearExplanation() {
    const explanationLabel = document.getElementById("explanationLabel");
    explanationLabel.innerHTML = "";
}

function setReferenceSite() {
    const referenceSite = document.getElementById("referenceSite");
    const referenceSiteLink = document.getElementById("referenceSiteLink");
    if (!referenceSite || !referenceSiteLink) return;

    referenceSiteLink.innerHTML = "";

    if (!Array.isArray(siteData) || siteData.length === 0) {
        referenceSite.hidden = true;
        return;
    }

    siteData.forEach((element) => {
        if (!element || !element.link || !element.name) return;

        const a = document.createElement("a");
        a.href = element.link;
        a.textContent = element.name;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        referenceSiteLink.appendChild(a);
    });

    referenceSite.hidden = referenceSiteLink.childElementCount === 0;
}

function clearReferenceSite() {
    const referenceSiteLink = document.getElementById("referenceSiteLink");
    referenceSiteLink.innerHTML = "";
}

const tittle = document.getElementById("tittle");
tittle?.addEventListener("pointerup", () => {
    tittle.style.backgroundColor = "white";
});

const scrollCheck = document.getElementById("scrollCheck");
const scrollText = document.getElementById("scrollText");
const startScrollBtn = document.getElementById("startScrollBtn");
const scrollPreview = document.getElementById("scrollPreview");
const scrollStatusLabel = document.getElementById("scrollStatusLabel");
const scrollPreviewLabel = document.getElementById("scrollPreviewLabel");

scrollText?.addEventListener("input", setScrollTextColor);

function setScrollTextColor() {
    scrollPreview.innerHTML = "";

    [...scrollText.value].forEach((char, index) => {
        const data = fontData[char];
        const span = document.createElement("span");

        span.textContent = char;

        if (!data) {
            span.style.color = "red";
            span.style.fontWeight = "bold";
        } else {
            span.style.color = "black";
            span.style.fontWeight = "normal";
        }

        scrollPreview.appendChild(span);
    });
}

scrollCheck?.addEventListener("change", () => {
    if (scrollCheck.checked) {
        scrollText.hidden = false;
        startScrollBtn.hidden = false;
        scrollStatusLabel.hidden = false;
        scrollPreview.hidden = false;
        scrollPreviewLabel.hidden = false;
        setScrollTextColor();
    } else {
        scrollText.hidden = true;
        startScrollBtn.hidden = true;
        scrollStatusLabel.hidden = true;
        scrollPreview.hidden = true;
        scrollPreviewLabel.hidden = true;

        stopScroll();

        if (destinationScrollTimer !== null) {
            clearTimeout(destinationScrollTimer);
            destinationScrollTimer = null;
        }

        if (destinationCycleSmallTimer !== null) {
            clearInterval(destinationCycleSmallTimer);
            destinationCycleSmallTimer = null;
        }

        if (renderTimer !== null) {
            clearTimeout(renderTimer);
            renderTimer = null;
        }

        destinationCycleActive = false;
        destinationCyclePhase = "normal";
        destinationCycleNormalScene = -1;
        destinationCycleInfoScene = -1;
        destinationCycleSmallMode = "destination";

        startRenderLoop();
        setScrollTextColor();
    }
});

const verticalSlideCheckbox = document.getElementById("verticalSlideCheckbox");
const vCheck = document.getElementById("verticalSlideCheck");
const vCheck2 = document.getElementById("verticalSlideCheck2");
vCheck?.addEventListener("change", () => {
    vCheck2.checked = false;
});
vCheck2?.addEventListener("change", () => {
    vCheck.checked = false;
});

const choppyScrollCheck = document.getElementById("choppyScrollCheck");
choppyScrollCheck?.addEventListener("change", () => {
    if (choppyScrollCheck.checked) {
        choppyScroll = true;
    } else {
        choppyScroll = false;
    }
});

const ledAgingCheck = document.getElementById("ledAgingCheck");
const ledAgingLebel = document.getElementById("ledAgingLebel");
const setLedAgingLebel = document.getElementById("setLedAgingLebel");
const ledAgingLebelValue = document.getElementById("ledAgingLebelValue");
ledAgingCheck?.addEventListener("change", () => {
    if (ledAgingCheck.checked) {
        isLedAging = true;
        setLedAgingLebel.hidden = false;
    } else {
        isLedAging = false;
        setLedAgingLebel.hidden = true;
    }
});

ledAgingLebel?.addEventListener("input", () => {
    ledAgingLebelValue.textContent = ledAgingLebel.value;
});


document.addEventListener("DOMContentLoaded", () => {
    const toggleLedSettingsBtn = document.getElementById("toggleLedSettingsBtn");
    const ledSettings = document.getElementById("ledSettings");
    if (toggleLedSettingsBtn && ledSettings) {
        toggleLedSettingsBtn.addEventListener("click", () => {
            const isHidden = ledSettings.hidden;
            ledSettings.hidden = !isHidden;
            toggleLedSettingsBtn.textContent = isHidden ? "LED設定を閉じる" : "LED設定を開く";
        });
    }
});

const animationCheck = document.getElementById("animationCheck");
animationCheck?.addEventListener("change", () => {
    if (animationCheck.checked) {
        nexAnimation = true;
    } else {
        nexAnimation = false;
    }
});

let animationTimer = null;

function startNexAnimation() {
    const maxAnimationNumber = Object.keys(
        getItem("animation", "animation")?.view?.normal || {}
    ).length;

    if (animationTimer !== null) {
        clearTimeout(animationTimer);
    }

    let count = 0;
    gAnimationNumber = 0;

    function nextAnimation() {
        if (count >= maxAnimationNumber) {
            gAnimationNumber = 0;
            render(gAnimationNumber);
            animationTimer = null;
            return;
        }

        gAnimationNumber++;
        render(gAnimationNumber);
        count++;

        let interval;

        if (count === 1) {
            interval = config.firstAnimationInterval || 700;
        } else if (count === maxAnimationNumber) {
            interval = config.lastAnimationInterval || 1000;
        } else {
            interval = config.animationInterval || 100;
        }

        animationTimer = setTimeout(nextAnimation, interval);
    }

    nextAnimation();
}

const destinationButtons = document.getElementById("destinationButtons");
const typeButtons = document.getElementById("typeButtons");
const carNumberButtons = document.getElementById("carNumberButtons");
const nextButtons = document.getElementById("nextModeButtons");
const informationButtons = document.getElementById("informationButtons");
const cursorLabel = document.getElementById("cursorLabel");
const cursorLabel2 = document.getElementById("cursorLabel2");
const cursorLabel3 = document.getElementById("cursorLabel3");

destinationButtons.addEventListener("mouseenter", (event) => {
    if (event.target.tagName === "BUTTON" && event.target.disabled) {
        const isOdawara = event.target.textContent.trim() === "aa";
        (isOdawara ? cursorLabel3 : cursorLabel).style.display = "block";
    }
}, true);

destinationButtons.addEventListener("mousemove", (event) => {
    if (event.target.tagName !== "BUTTON" || !event.target.disabled) {
        cursorLabel.style.display = "none";
        cursorLabel3.style.display = "none";
        return;
    }

    const isOdawara = event.target.textContent.trim() === "aa";
    const label = isOdawara ? cursorLabel3 : cursorLabel;

    cursorLabel.style.display = isOdawara ? "none" : "block";
    cursorLabel3.style.display = isOdawara ? "block" : "none";

    label.style.left = `${event.clientX + 12}px`;
    label.style.top = `${event.clientY - 30}px`;
});
carNumberButtons.addEventListener("mousemove", (event) => {
    if (event.target.tagName !== "BUTTON" || !event.target.disabled) {
        cursorLabel2.style.display = "none";
        return;
    }

    cursorLabel2.style.display = "block";
    cursorLabel2.style.left = `${event.clientX + 12}px`;
    cursorLabel2.style.top = `${event.clientY - 30}px`;
});
typeButtons.addEventListener("mousemove", (event) => {
    if (event.target.tagName !== "BUTTON" || !event.target.disabled) {
        cursorLabel.style.display = "none";
        return;
    }

    cursorLabel.style.display = "block";
    cursorLabel.style.left = `${event.clientX + 12}px`;
    cursorLabel.style.top = `${event.clientY - 30}px`;
});
nextButtons.addEventListener("mousemove", (event) => {
    if (event.target.tagName !== "BUTTON" || !event.target.disabled) {
        cursorLabel.style.display = "none";
        return;
    }

    cursorLabel.style.display = "block";
    cursorLabel.style.left = `${event.clientX + 12}px`;
    cursorLabel.style.top = `${event.clientY - 30}px`;
});
informationButtons.addEventListener("mousemove", (event) => {
    if (event.target.tagName !== "BUTTON" || !event.target.disabled) {
        cursorLabel.style.display = "none";
        return;
    }

    cursorLabel.style.display = "block";
    cursorLabel.style.left = `${event.clientX + 12}px`;
    cursorLabel.style.top = `${event.clientY - 30}px`;
});

function hideCursorLabels() {
    cursorLabel.style.display = "none";
    cursorLabel2.style.display = "none";
    cursorLabel3.style.display = "none";
}

document.addEventListener("pointerdown", hideCursorLabels, true);

destinationButtons.addEventListener("mouseleave", () => {
    cursorLabel.style.display = "none";
    cursorLabel3.style.display = "none";
});
typeButtons.addEventListener("mouseleave", () => {
    cursorLabel.style.display = "none";
});
carNumberButtons.addEventListener("mouseleave", () => {
    cursorLabel2.style.display = "none";
});
nextButtons.addEventListener("mouseleave", () => {
    cursorLabel.style.display = "none";
});
informationButtons.addEventListener("mouseleave", () => {
    cursorLabel.style.display = "none";
});

function setButtonDisabled(btn, disabled, message = "") {
    if (!btn) return;

    // disabled 状態に応じた最新のメッセージを保持し、イベントは一度だけ登録する。
    btn.dataset.disabledMessage = disabled ? message : "";

    if (btn.dataset.disabledTooltipInitialized === "true") return;
    btn.dataset.disabledTooltipInitialized = "true";

    btn.addEventListener("mouseenter", () => {
        const cursorLabel = document.getElementById("cursorLabel");
        if (!cursorLabel) return;
        cursorLabel.textContent = btn.disabled ? (btn.dataset.disabledMessage || "") : "";
    });

    btn.addEventListener("mouseleave", () => {
        const cursorLabel = document.getElementById("cursorLabel");
        if (cursorLabel) cursorLabel.textContent = "";
    });
}