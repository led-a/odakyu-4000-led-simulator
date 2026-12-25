function createTypeButtons() {
    const container = document.getElementById("typeButtons");
    container.innerHTML = "";
    const typeCategory = getCategory("type");
    if (!typeCategory) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.typeDistinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    normalBtn.textContent = "種別なし";
    normalBtn.addEventListener("click", () => {
        setSelected(container, normalBtn);
        if (typeId === null) {
            normalBtn.classList.add("selected");
        }
        typeId = null;
        typeScroll = null;
        const typeLabel = document.getElementById("type");
        typeLabel.textContent = "種別:なし"
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
        const destinationButtons = document.querySelectorAll("#destinationButtons button");
        destinationButtons.forEach(destinationBtn => {
            destinationBtn.disabled = false;
        });
        const cursorLabel = document.getElementById("cursorLabel");
        const cursorLabel3 = document.getElementById("cursorLabel3");
        if (cursorLabel) {
            cursorLabel.textContent = "";
            cursorLabel.style.display = "none";
        }
        if (cursorLabel3) {
            cursorLabel3.textContent = "";
            cursorLabel3.style.display = "none";
        }
        const subSelectedDestination = document.querySelector("#destinationButtons button.sub_selected");
        const restoreDestinationId = previousDestinationId;
        if (subSelectedDestination) subSelectedDestination.classList.remove("sub_selected");
        if (restoreDestinationId != null) {
            const restoreButton = [...destinationButtons].find(button =>
                button.dataset.destinationId === String(restoreDestinationId)
            );
            if (restoreButton) {
                destinationId = restoreDestinationId;
                restoreButton.classList.remove("sub_selected");
                restoreButton.classList.add("selected");
                const destinationLabel = document.getElementById("destination");
                if (destinationLabel) destinationLabel.textContent = "行先:" + getName("destination", destinationId);
                previousDestinationId = null;
            }
        }
        // 種別なしに戻した後も、現在の行先に応じて行先スクロールを再判定する。
        if (config.hasDestinationScroll && destinationId != null) {
            const destinationData = getItem("destination", destinationId);
            const nullDestination = getItem("destination", "null_destination");
            const view = isDestinationFullScreen(destinationData) ? "full" : "normal";
            const destinationJaWidth = destinationData.view?.[view]?.ja?.width;
            const destinationEnWidth = destinationData.view?.[view]?.en?.width;
            const nullDestinationJaWidth = nullDestination.view?.[view]?.ja?.width;
            const nullDestinationEnWidth =
                nullDestination.view?.[view]?.en?.width ?? nullDestination.view?.[view]?.ja?.width;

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
        } else {
            destinationScroll = false;
            stopDestinationScroll("ja");
            stopDestinationScroll("en");
        }
        destinationButtons.forEach(destinationBtn => {
            const destinationName = destinationBtn.textContent.trim();
            const isSpecialDestination =
                destinationName === "札幌" 
                || destinationName === "伊達紋別" 
                || destinationName === "熱郛" 
                || destinationName === "ニセコ"
                || destinationName === "幕別"
                || destinationName === "厚内";

            destinationBtn.disabled = isSpecialDestination;

            if (isSpecialDestination) {
                setButtonDisabled(
                    destinationBtn,
                    true,
                    `「${destinationName}」の表示データはありません。`
                );
            }
        });
        const typeButtons = document.querySelectorAll("#typeButtons button");
        typeButtons.forEach(typeBtn => {
            const typeName = typeBtn.textContent.trim();
            const specialType = typeName === "試運転";
            typeBtn.disabled = specialType;
            if (specialType) {
                setButtonDisabled(
                    typeBtn,
                    specialType,
                    `「${typeName}」の表示データはありません。`
                );
            }
        })
        // 種別なしに戻したら、種別による次駅・案内の無効化を解除する。
        // 次駅自体に表示データがないボタンは、従来どおり disabled を維持する。
        const nextButtons = document.querySelectorAll("#nextModeButtons button");
        nextButtons.forEach(nextBtn => {
            const hasNoNextData = nextBtn.dataset.noNextData === "true";
            nextBtn.disabled = hasNoNextData;
            setButtonDisabled(
                nextBtn,
                hasNoNextData,
                hasNoNextData
                    ? `「${nextBtn.textContent.trim()}」の表示データはありません。`
                    : ""
            );
            nextBtn.classList.remove("sub_selected");
        });

        const restoreNextButton = previousNextId === null
            ? null
            : [...nextButtons].find(button =>
                button.dataset.nextId === String(previousNextId)
            );
        if (restoreNextButton && !restoreNextButton.disabled) {
            nextId = previousNextId;
            displayMode = "next";
            langIndex = 0;
            restoreNextButton.classList.add("selected");
            const nextModeLabel = document.getElementById("nextMode");
            if (nextModeLabel) {
                nextModeLabel.textContent = "次駅:" + getName("next", nextId);
            }
            previousNextId = null;
        } else if (previousNextId !== null) {
            previousNextId = null;
        }

        // 案内ボタンも種別による disabled と sub_selected を解除し、選択を復元する。
        const informationButtons = document.querySelectorAll("#informationButtons button");
        informationButtons.forEach(informationBtn => {
            informationBtn.disabled = false;
            setButtonDisabled(informationBtn, false);
            informationBtn.classList.remove("sub_selected");
        });

        const restoreInformationButton = previousInformationId === null
            ? null
            : [...informationButtons].find(button =>
                button.dataset.informationId === String(previousInformationId)
            );
        if (restoreInformationButton) {
            informationId = previousInformationId;
            restoreInformationButton.classList.add("selected");
            const informationLabel = document.getElementById("information");
            if (informationLabel) {
                informationLabel.textContent =
                    "案内:" + getName("information", informationId);
            }
            previousInformationId = null;
        } else if (previousInformationId !== null) {
            previousInformationId = null;
        }

        if (typeof updateDestinationViewError === "function") {
            updateDestinationViewError(destinationId, nextId);
        }

        render();
        startRenderLoop();
    });
    container.appendChild(normalBtn);
    if (config.typeDistinction) {
        typeCategory.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(item => {
                    const btn = document.createElement("button");
                    if (item.id === typeId) {
                        btn.classList.add("selected");
                    }
                    const label =
                        item.view?.normal?.ja?.name ??
                        item.view?.normal?.en?.name ??
                        item.view?.full?.ja?.name ??
                        item.view?.full?.en?.name ??
                        item.view?.normal2?.ja?.name ??
                        item.view?.normal2?.en?.name ??
                        item.view?.normal3?.ja?.name ??
                        item.view?.normal3?.en?.name ??
                        item.view?.normal4?.ja?.name ??
                        item.view?.normal4?.en?.name ??
                        item.view?.normal5?.ja?.name ??
                        item.view?.normal5?.en?.name ??
                        item.view?.full_small?.ja?.name ??
                        item.view?.full_small?.en?.name ??
                        item.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        typeId = item.id;
                        typeScrollId = null;
                        clickTypeBtn = true;
                        if (config.hasTypeScroll) {
                            const typeData = getItem("type", typeId);
                            const nullType = getItem("type", "null_type");
                            let view;
                            if (isTypeFullScreen(typeData)) {
                                view = "full";
                            } else {
                                view = "normal"
                            }
                            const typeJaWidth = typeData.view?.[view]?.ja?.width;
                            const typeEnWidth = typeData.view?.[view]?.en?.width;
                            const nullTypeJaWidth = nullType.view?.[view]?.ja?.width;
                            const nullTypeEnWidth = nullType.view?.[view]?.en?.width ?? nullType.view?.[view]?.ja?.width;
                            typeScroll =
                                typeJaWidth !== nullTypeJaWidth ||
                                typeEnWidth !== nullTypeEnWidth;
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
                        if (config.hasDestinationScroll) {
                            if (destinationId != null) {
                                const destinationData = getItem("destination", destinationId);
                                const nullDestination = getItem("destination", "null_destination");
                                let view;
                                if (isDestinationFullScreen(destinationData)) {
                                    view = "full";
                                } else {
                                    view = "normal"
                                }
                                const destinationJaWidth =
                                    destinationData.view?.[view]?.ja?.width;
                                const destinationEnWidth =
                                    destinationData.view?.[view]?.en?.width;
                                const nullDestinationJaWidth =
                                    nullDestination.view?.[view]?.ja?.width;
                                const nullDestinationEnWidth =
                                    nullDestination.view?.[view]?.en?.width ?? nullDestination.view?.[view]?.ja?.width;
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
                        const typeLabel = document.getElementById("type");
                        const typeName = getName("type", typeId);
                        typeLabel.textContent = "種別:" + typeName;
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸ " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸ " : "▾ ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(item => {
                const btn = document.createElement("button");
                if (item.id === typeId) {
                    btn.classList.add("selected");
                }
                const label =
                    item.view?.normal?.ja?.name ??
                    item.view?.normal?.en?.name ??
                    item.view?.full?.ja?.name ??
                    item.view?.full?.en?.name ??
                    item.view?.normal2?.ja?.name ??
                    item.view?.normal2?.en?.name ??
                    item.view?.normal3?.ja?.name ??
                    item.view?.normal3?.en?.name ??
                    item.view?.normal4?.ja?.name ??
                    item.view?.normal4?.en?.name ??
                    item.view?.normal5?.ja?.name ??
                    item.view?.normal5?.en?.name ??
                    item.view?.full_small?.ja?.name ??
                    item.view?.full_small?.en?.name ??
                    item.name ??
                    "no-name";
                btn.textContent = label;
                if (label.length > 6) {
                    btn.style.fontSize = "10px";
                }
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    typeId = item.id;
                    typeScrollId = null;
                    clickTypeBtn = true;
                    if (config.hasTypeScroll) {
                        const typeData = getItem("type", typeId);
                        const nullType = getItem("type", "null_type");
                        let view;
                        if (isTypeFullScreen(typeData)) {
                            view = "full";
                        } else {
                            view = "normal"
                        }
                        const typeJaWidth = typeData.view?.[view]?.ja?.width;
                        const typeEnWidth = typeData.view?.[view]?.en?.width;
                        const nullTypeJaWidth = nullType.view?.[view]?.ja?.width;
                        const nullTypeEnWidth = nullType.view?.[view]?.en?.width ?? nullType.view?.[view]?.ja?.width;
                        typeScroll =
                            typeJaWidth !== nullTypeJaWidth ||
                            typeEnWidth !== nullTypeEnWidth;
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
                    if (config.hasDestinationScroll) {
                        if (destinationId != null) {
                            const destinationData = getItem("destination", destinationId);
                            const nullDestination = getItem("destination", "null_destination");
                            let view;
                            if (isDestinationFullScreen(destinationData)) {
                                view = "full";
                            } else {
                                view = "normal"
                            }
                            const destinationJaWidth =
                                destinationData.view?.[view]?.ja?.width;
                            const destinationEnWidth =
                                destinationData.view?.[view]?.en?.width;
                            const nullDestinationJaWidth =
                                nullDestination.view?.[view]?.ja?.width;
                            const nullDestinationEnWidth =
                                nullDestination.view?.[view]?.en?.width ?? nullDestination.view?.[view]?.ja?.width;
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
                    const typeLabel = document.getElementById("type");
                    const typeName = getName("type", typeId);
                    typeLabel.textContent = "種別:" + typeName;
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                });
                groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("typeButtons");
        const category = getCategory("type");
        category?.items.forEach(item => {
            const btn = document.createElement("button");
            if (item.id === typeId) {
                btn.classList.add("selected");
            }
            const label =
                item.view?.normal?.ja?.name ??
                item.view?.normal?.en?.name ??
                item.view?.full?.ja?.name ??
                item.view?.full?.en?.name ??
                item.view?.normal2?.ja?.name ??
                item.view?.normal2?.en?.name ??
                item.view?.normal3?.ja?.name ??
                item.view?.normal3?.en?.name ??
                item.view?.normal4?.ja?.name ??
                item.view?.normal4?.en?.name ??
                item.view?.normal5?.ja?.name ??
                item.view?.normal5?.en?.name ??
                item.view?.full_small?.ja?.name ??
                item.view?.full_small?.en?.name ??
                item.name ??
                "no-name";
            btn.textContent = label;
            if (label.length > 6) {
                btn.style.fontSize = "10px";
            }
            btn.addEventListener("click", () => {
                setSelected(container, btn);
                typeId = item.id;
                typeScrollId = null;
                clickTypeBtn = true;
                const destinationButtons = document.querySelectorAll("#destinationButtons button");
                const carNumberButtons = document.querySelectorAll("#carNumberButtons button");
                const nextButtons = document.querySelectorAll("#nextModeButtons button");
                const informationButtons = document.querySelectorAll("#informationButtons button");
                const isSpecialType =
                    label === "回送" ||
                    label === "試運転" ||
                    label === "臨時" ||
                    label === "団体専用" ||
                    label === "快速" ||
                    label === "JR";
                const isShiosai =
                    label === "特急しおさい" ||
                    label === "特急しおさい（総武本線経由）";
                destinationButtons.forEach(destinationBtn => {
                    const destinationName = destinationBtn.textContent.trim();
                    const isOfuna = destinationName === "横浜・大船";
                    const isOdawara = destinationName === "aa";
                    const isNoDestination = destinationName === "行先なし";
                    const isSpecialDestination = 
                        destinationName === "札幌" 
                        || destinationName === "伊達紋別" 
                        || destinationName === "熱郛" 
                        || destinationName === "ニセコ"
                        || destinationName === "幕別"
                        || destinationName === "厚内";
                    destinationBtn.disabled =
                        isSpecialDestination ||
                        (!isNoDestination && (isSpecialType || ((isOfuna || isOdawara) && isShiosai)));
                    const cursorLabel = document.getElementById ("cursorLabel");
                    const cursorLabel3 = document.getElementById ("cursorLabel3");
                    if ((isOfuna || isOdawara) && isShiosai) {
                        if (isOfuna) {
                            cursorLabel.textContent = "「特急しおさい横浜・大船行き」は表示できません。"
                        } else {
                            cursorLabel3.textContent = "「特急しおさい小田原行き」は表示できません。"
                        }
                    } else if (isSpecialType) {
                        setButtonDisabled(
                            destinationBtn,
                            isSpecialType,
                            `「${label}」では行先を表示しません。`
                        );
                    } else if (isSpecialDestination) {
                        setButtonDisabled(
                            destinationBtn,
                            isSpecialDestination,
                            `「${destinationName}」の表示データはありません。`
                        );
                    }
                });
                carNumberButtons.forEach(carNumberBtn => {
                    const isNoCarNumber = carNumberBtn.textContent.trim() === "号車なし";
                    carNumberBtn.disabled = !isNoCarNumber && label === "回送";
                    const cursorLabel2 = document.getElementById ("cursorLabel2");
                    if (label === "回送") {
                        cursorLabel2.textContent = `「回送」では号車を表示しません。`
                    }
                })
                nextButtons.forEach(nextBtn => {
                    const isNoNext = nextBtn.textContent.trim() === "次駅なし";
                    nextBtn.disabled = !isNoNext && isSpecialType;
                    if (isSpecialType) {
                        setButtonDisabled(
                            nextBtn,
                            isSpecialType,
                            `「${label}」では次駅を表示しません。`
                        );
                    }
                })
                informationButtons.forEach(informationBtn => {
                    const isNoInformation = informationBtn.textContent.trim() === "案内なし";
                    informationBtn.disabled = !isNoInformation && isSpecialType;
                    if (isSpecialType) {
                        setButtonDisabled(
                            informationBtn,
                            isSpecialType,
                            `「${label}」では案内を表示しません。`
                        );
                    }
                });
                const selectedNext = document.querySelector("#nextModeButtons button.selected");
                const selectedInformation = document.querySelector("#informationButtons button.selected");
                if (selectedNext?.disabled) {
                    previousNextId = nextId;
                    selectedNext.classList.remove("selected");
                    selectedNext.classList.add("sub_selected");
                    nextId = null;
                    displayMode = "normal";
                    document.getElementById("nextMode").textContent = "次駅:なし";
                }
                if (selectedInformation?.disabled) {
                    previousInformationId = informationId;
                    selectedInformation.classList.remove("selected");
                    selectedInformation.classList.add("sub_selected");
                    informationId = null;
                    document.getElementById("information").textContent = "案内:なし";
                }
                if (!isSpecialType && previousNextId !== null && nextId === null) {
                    const previousNextButton = [...nextButtons].find(button =>
                        button.dataset.nextId === String(previousNextId)
                    );
                    if (previousNextButton && !previousNextButton.disabled) {
                        nextId = previousNextId;
                        previousNextButton.classList.remove("sub_selected");
                        previousNextButton.classList.add("selected");
                        document.getElementById("nextMode").textContent = "次駅:" + getName("next", nextId);
                        previousNextId = null;
                    }
                }
                if (!isSpecialType && previousInformationId !== null && informationId === null) {
                    const previousInformationButton = [...informationButtons].find(button =>
                        button.dataset.informationId === String(previousInformationId)
                    );
                    if (previousInformationButton && !previousInformationButton.disabled) {
                        informationId = previousInformationId;
                        previousInformationButton.classList.remove("sub_selected");
                        previousInformationButton.classList.add("selected");
                        document.getElementById("information").textContent = "案内:" + getName("information", informationId);
                        previousInformationId = null;
                    }
                }
                const selectedDestination = document.querySelector("#destinationButtons button.selected");
                const selectedCarNumber = document.querySelector("#carNumberButtons button.selected");
                if (selectedDestination?.disabled) {
                    previousDestinationId = destinationId;
                    selectedDestination.classList.remove("selected");
                    selectedDestination.classList.add("sub_selected");
                    destinationId = null;
                    const destinationLabel = document.getElementById("destination");
                    destinationLabel.textContent = "行先:なし";
                    render();
                    startRenderLoop();
                }
                if (selectedCarNumber?.disabled) {
                    previousCarNumberId = carNumberId
                    selectedCarNumber.classList.remove("selected");
                    selectedCarNumber.classList.add("sub_selected");
                    carNumberId = null;
                    const carNumberLabel = document.getElementById("carNumber");
                    carNumberLabel.textContent = "号車:なし";
                    render();
                    startRenderLoop();
                }
                const previousDestinationButton = previousDestinationId === null
                    ? null
                    : [...destinationButtons].find(destinationBtn =>
                        destinationBtn.dataset.destinationId === previousDestinationId
                    );
                if (
                    !isSpecialType &&
                    previousDestinationId !== null &&
                    destinationId === null &&
                    previousDestinationButton &&
                    !previousDestinationButton.disabled
                ) {
                    destinationId = previousDestinationId;
                    const destinationName = getName("destination", destinationId);
                    previousDestinationButton.classList.add("selected");
                    previousDestinationButton.classList.remove("sub_selected");
                    const destinationLabel = document.getElementById("destination");
                    destinationLabel.textContent = "行先:" + destinationName;
                    previousDestinationId = null;
                    render();
                    startRenderLoop();
                }
                if (label !== "回送" && previousCarNumberId !== null) {
                    carNumberId = previousCarNumberId;
                    const carNumberName = getName("carNumber", carNumberId);
                    carNumberButtons.forEach(carNumberBtn => {
                        if (carNumberBtn.textContent.trim() === carNumberName) {
                            carNumberBtn.classList.add("selected");
                            carNumberBtn.classList.remove("sub_selected");
                        }
                    });
                    const carNumberLabel = document.getElementById("carNumber");
                    carNumberLabel.textContent = "号車:" + carNumberName;
                    previousCarNumberId = null;
                    render();
                    startRenderLoop();
                }
                if (config.hasTypeScroll) {
                    const typeData = getItem("type", typeId);
                    const nullType = getItem("type", "null_type");
                    let view;
                    if (isTypeFullScreen(typeData)) {
                        view = "full";
                    } else {
                        view = "normal"
                    }
                    const typeJaWidth = typeData.view?.[view]?.ja?.width;
                    const typeEnWidth = typeData.view?.[view]?.en?.width;
                    const nullTypeJaWidth = nullType.view?.[view]?.ja?.width;
                    const nullTypeEnWidth = nullType.view?.[view]?.en?.width ?? nullType.view?.[view]?.ja?.width;
                    typeScroll =
                        typeJaWidth !== nullTypeJaWidth ||
                        typeEnWidth !== nullTypeEnWidth;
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
                if (config.hasDestinationScroll) {
                    if (destinationId != null) {
                        const destinationData = getItem("destination", destinationId);
                        const nullDestination = getItem("destination", "null_destination");
                        let view;
                        if (isDestinationFullScreen(destinationData)) {
                            view = "full";
                        } else {
                            view = "normal"
                        }
                        const destinationJaWidth =
                            destinationData.view?.[view]?.ja?.width;
                        const destinationEnWidth =
                            destinationData.view?.[view]?.en?.width;
                        const nullDestinationJaWidth =
                            nullDestination.view?.[view]?.ja?.width;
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
                const typeLabel = document.getElementById("type");
                const typeName = getName("type", typeId);
                typeLabel.textContent = "種別:" + typeName;
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
            });
            container.appendChild(btn);
        });
    }
}
function createCarNumberButtons() {
    const container = document.getElementById("carNumberButtons");
    container.innerHTML = "";
    const carNumberCategory = getCategory("carNumber");
    if (!carNumberCategory) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.carNumberDistinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    if (selectedVehicle.id != "keio1000") {
        normalBtn.textContent = "号車なし";
    } else {
        normalBtn.textContent = "案内3なし";
    }
    normalBtn.addEventListener ("click", () => {
        setSelected(container, normalBtn);
        if (carNumberId === null) {
            normalBtn.classList.add("selected");
        }
        carNumberId = null;
        clickTypeBtn = false;
        const carNumberLabel = document.getElementById("carNumber");
        if (selectedVehicle.id != "keio1000") {
            carNumberLabel.textContent = "号車:なし";
        } else {
            carNumberLabel.textContent = "案内3:なし";
        }
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
    });
    container.appendChild(normalBtn);
    if (config.carNumberDistinction) {
        carNumberCategory.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(item => {
                    const btn = document.createElement("button");
                    if (item.id === carNumberId) {
                        btn.classList.add("selected");
                    }
                    const label =
                        item.view?.normal?.ja?.name ??
                        item.view?.normal?.en?.name ??
                        item.view?.full?.ja?.name ??
                        item.view?.full?.en?.name ??
                        item.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        carNumberId = item.id;
                        clickTypeBtn = false;
                        const carNumberLabel = document.getElementById("carNumber");
                        const carNumberName = getName("carNumber", carNumberId)
                        if (selectedVehicle.id != "keio1000") {
                            carNumberLabel.textContent = "号車:" + carNumberName;
                        } else {
                            carNumberLabel.textContent = "案内3:" + carNumberName;
                        }
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸ " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸ " : "▾ ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(item => {
                const btn = document.createElement("button");
                if (item.id === carNumberId) {
                    btn.classList.add("selected");
                }
                const label =
                    item.view?.normal?.ja?.name ??
                    item.view?.normal?.en?.name ??
                    item.view?.full?.ja?.name ??
                    item.view?.full?.en?.name ??
                    item.name ??
                    "no-name";
                btn.textContent = label;
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    carNumberId = item.id;
                    clickTypeBtn = false;
                    const carNumberLabel = document.getElementById("carNumber");
                    const carNumberName = getName("carNumber", carNumberId)
                    if (selectedVehicle.id != "keio1000") {
                        carNumberLabel.textContent = "号車:" + carNumberName;
                    } else {
                        carNumberLabel.textContent = "案内3:" + carNumberName;
                    }
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                });
            groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("carNumberButtons");
        const category = getCategory("carNumber");
        category?.items.forEach(item => {
            const btn = document.createElement("button");
            if (item.id === carNumberId) {
                btn.classList.add("selected");
            }
            const label =
                item.view?.normal?.ja?.name ??
                item.view?.normal?.en?.name ??
                item.view?.full?.ja?.name ??
                item.view?.full?.en?.name ??
                item.name ??
                "no-name";
            btn.textContent = label;
            btn.addEventListener ("click", () => {
                setSelected(container, btn);
                carNumberId = item.id;
                clickTypeBtn = false;
                const carNumberLabel = document.getElementById("carNumber");
                const carNumberName = getName("carNumber", carNumberId)
                if (selectedVehicle.id != "keio1000") {
                    carNumberLabel.textContent = "号車:" + carNumberName;
                } else {
                    carNumberLabel.textContent = "案内3:" + carNumberName;
                }
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
            });
            container.appendChild(btn);
        });
    }
}
function createDestinationButtons() {
    const container = document.getElementById("destinationButtons");
    container.innerHTML = "";
    const destinationCategory = getCategory("destination");
    if (!destinationCategory) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.destinationDistinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    normalBtn.textContent = "行先なし";
    normalBtn.addEventListener ("click", () => {
        setSelected(container, normalBtn);
        if (destinationId === null) {
            normalBtn.classList.add("selected");
        }
        destinationId = null;
        destinationScroll = null;
        clickTypeBtn = false;
        const destinationLabel = document.getElementById("destination");
        destinationLabel.textContent = "行先:なし"
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
        if (destinationId) { 
            const dest = getItem("destination", destinationId);
            const error = document.getElementById("error");
            if (nextId === null && !dest.view.normal) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅なし）の表示データはありません。`
            } else if (nextId !== null && !dest.view.small) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の表示データはありません。`
            } else if (nextId !== null && !dest.view.small.ja) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の日本語の表示データはありません。`
            } else if (nextId !== null && (!dest.view.small.en || dest.view.small.en.data === null)) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の英語の表示データはありません。`
            } else {
                error.hidden = true;
            }
        }
    });
    container.appendChild(normalBtn);
    if (config.destinationDistinction) {
        destinationCategory.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(dest => {
                    const btn = document.createElement("button");
                    btn.dataset.destinationId = dest.id;
                    btn.dataset.cursorLabel = "cursorLabel";
                    if (dest.id === destinationId) {
                        btn.classList.add("selected");
                    }
                    const label =
                        dest.view?.normal?.ja?.name ??
                        dest.view?.normal?.en?.name ??
                        dest.view?.small?.ja?.name ??
                        dest.view?.small?.en?.name ??
                        dest.view?.full?.ja?.name ??
                        dest.view?.full?.en?.name ??
                        dest.view?.normal2?.ja?.name ??
                        dest.view?.normal2?.en?.name ??
                        dest.view?.normal3?.ja?.name ??
                        dest.view?.normal3?.en?.name ??
                        dest.view?.normal4?.ja?.name ??
                        dest.view?.normal4?.en?.name ??
                        dest.view?.normal5?.ja?.name ??
                        dest.view?.normal5?.en?.name ??
                        dest.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        destinationId = dest.id;
                        destinationScrollId = null;
                        clickTypeBtn = false;
                        if (config.hasDestinationScroll) {
                            const typeData = getItem("type", typeId);
                            const destinationData = getItem("destination", destinationId);
                            const nullDestination = getItem("destination", "null_destination");
                            let view;
                            if (isDestinationFullScreen(destinationData)) {
                                view = "full";
                            } else {
                                view = "normal"
                            }
                            const destinationJaWidth = destinationData.view?.[view]?.ja?.width;
                            const destinationEnWidth = destinationData.view?.[view]?.en?.width;
                            const nullDestinationJaWidth =
                                nullDestination.view?.[view]?.ja?.width;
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
                        if (config.hasTypeScroll) {
                            if (typeId != null) {
                                const typeData = getItem("type", typeId);
                                const nullType = getItem("type", "null_type");
                                let view;
                                if (isTypeFullScreen(typeData)) {
                                    view = "full";
                                } else {
                                    view = "normal"
                                }
                                const typeJaWidth =
                                    typeData.view?.[view]?.ja?.width;
                                const typeEnWidth =
                                    typeData.view?.[view]?.en?.width;
                                const nullTypeJaWidth =
                                    nullType.view?.[view]?.ja?.width;
                                const nullTypeEnWidth =
                                    nullType.view?.[view]?.en?.width ??
                                    nullType.view?.[view]?.ja?.width;
                                typeScroll =
                                    typeJaWidth !== nullTypeJaWidth ||
                                    typeEnWidth !== nullTypeEnWidth;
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
                        const destinationLabel = document.getElementById("destination");
                        const destinationName = getName("destination", destinationId);
                        destinationLabel.textContent = "行先:" + destinationName;
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸  " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸  " : "▾  ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(dest => {
                const btn = document.createElement("button");
                    btn.dataset.destinationId = dest.id;
                if (dest.id === destinationId) {
                    btn.classList.add("selected");
                }
                const label =
                    dest.view?.normal?.ja?.name ??
                    dest.view?.normal?.en?.name ??
                    dest.view?.small?.ja?.name ??
                    dest.view?.small?.en?.name ??
                    dest.view?.full?.ja?.name ??
                    dest.view?.full?.en?.name ??
                    dest.view?.normal2?.ja?.name ??
                    dest.view?.normal2?.en?.name ??
                    dest.view?.normal3?.ja?.name ??
                    dest.view?.normal3?.en?.name ??
                    dest.view?.normal4?.ja?.name ??
                    dest.view?.normal4?.en?.name ??
                    dest.view?.normal5?.ja?.name ??
                    dest.view?.normal5?.en?.name ??
                    dest.name ??
                    "no-name";
                btn.textContent = label;
                if (label.length > 6) {
                    btn.style.fontSize = "10px";
                }
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    destinationId = dest.id;
                    destinationScrollId = null;
                    clickTypeBtn = false;
                    if (config.hasDestinationScroll) {
                        const typeData = getItem("type", typeId);
                        const destinationData = getItem("destination", destinationId);
                        const nullDestination = getItem("destination", "null_destination");
                        let view;
                        if (isDestinationFullScreen(destinationData)) {
                            view = "full";
                        } else {
                            view = "normal"
                        }
                        const destinationJaWidth = destinationData.view?.[view]?.ja?.width;
                        const destinationEnWidth = destinationData.view?.[view]?.en?.width;
                        const nullDestinationJaWidth =
                            nullDestination.view?.[view]?.ja?.width;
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
                    if (config.hasTypeScroll) {
                        if (typeId != null) {
                            const typeData = getItem("type", typeId);
                            const nullType = getItem("type", "null_type");
                            let view;
                            if (isTypeFullScreen(typeData)) {
                                view = "full";
                            } else {
                                view = "normal"
                            }
                            const typeJaWidth =
                                typeData.view?.[view]?.ja?.width;
                            const typeEnWidth =
                                typeData.view?.[view]?.en?.width;
                            const nullTypeJaWidth =
                                nullType.view?.[view]?.ja?.width;
                            const nullTypeEnWidth =
                                nullType.view?.[view]?.en?.width ??
                                nullType.view?.[view]?.ja?.width;
                            typeScroll =
                                typeJaWidth !== nullTypeJaWidth ||
                                typeEnWidth !== nullTypeEnWidth;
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
                    const destinationLabel = document.getElementById("destination");
                    const destinationName = getName("destination", destinationId);
                    destinationLabel.textContent = "行先:" + destinationName;
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                    if (destinationId) { 
                        const error = document.getElementById("error");
                        if (nextId === null && !dest.view.normal) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅なし）の表示データはありません。`
                        } else if (nextId !== null && !dest.view.small) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の表示データはありません。`
                        } else if (nextId !== null && !dest.view.small.ja) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の日本語の表示データはありません。`
                        } else if (nextId !== null && (!dest.view.small.en || dest.view.small.en.data === null)) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の英語の表示データはありません。`
                        } else {
                            error.hidden = true;
                        }
                    }
                });
            groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("destinationButtons");
        const category = getCategory("destination");
        category?.items.forEach(dest => {
            const btn = document.createElement("button");
            btn.dataset.destinationId = dest.id;
            if (dest.id === destinationId) {
                btn.classList.add("selected");
            }
            const label =
                dest.view?.normal?.ja?.name ??
                dest.view?.normal?.en?.name ??
                dest.view?.small?.ja?.name ??
                dest.view?.small?.en?.name ??
                dest.view?.full?.ja?.name ??
                dest.view?.full?.en?.name ??
                dest.view?.normal2?.ja?.name ??
                dest.view?.normal2?.en?.name ??
                dest.view?.normal3?.ja?.name ??
                dest.view?.normal3?.en?.name ??
                dest.view?.normal4?.ja?.name ??
                dest.view?.normal4?.en?.name ??
                dest.view?.normal5?.ja?.name ??
                dest.view?.normal5?.en?.name ??
                dest.name ??
                "no-name";
            btn.textContent = label;
            if (label.length > 6) {
                btn.style.fontSize = "10px";
            }
            btn.addEventListener("click", () => {
                setSelected(container, btn);
                destinationId = dest.id;
                destinationScrollId = null;
                clickTypeBtn = false;
                const destinationButtons = document.querySelectorAll("#destinationButtons button");
                destinationButtons.forEach(destinationBtn => {
                    if (destinationBtn.classList.contains("sub_selected")) {
                        destinationBtn.classList.remove("sub_selected");
                    }
                });
                if (config.hasDestinationScroll) {
                    const typeData = getItem("type", typeId);
                    const destinationData = getItem("destination", destinationId);
                    const nullDestination = getItem("destination", "null_destination");
                    let view;
                    if (isDestinationFullScreen(destinationData)) {
                        view = "full";
                    } else {
                        view = "normal"
                    }
                    const destinationJaWidth = destinationData.view?.[view]?.ja?.width;
                    const destinationEnWidth = destinationData.view?.[view]?.en?.width;
                    const nullDestinationJaWidth =
                        nullDestination.view?.[view]?.ja?.width;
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
                if (config.hasTypeScroll) {
                    if (typeId != null) {
                        const typeData = getItem("type", typeId);
                        const nullType = getItem("type", "null_type");
                        let view;
                        if (isTypeFullScreen(typeData)) {
                            view = "full";
                        } else {
                            view = "normal"
                        }
                        const typeJaWidth =
                            typeData.view?.[view]?.ja?.width;
                        const typeEnWidth =
                            typeData.view?.[view]?.en?.width;
                        const nullTypeJaWidth =
                            nullType.view?.[view]?.ja?.width;
                        const nullTypeEnWidth =
                            nullType.view?.[view]?.en?.width ??
                            nullType.view?.[view]?.ja?.width;
                        typeScroll =
                            typeJaWidth !== nullTypeJaWidth ||
                            typeEnWidth !== nullTypeEnWidth;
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
                const destinationLabel = document.getElementById("destination");
                const destinationName = getName("destination", destinationId);
                destinationLabel.textContent = "行先:" + destinationName;
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
                if (destinationId) { 
                    const error = document.getElementById("error");
                    if (nextId === null && !dest.view.normal) {
                        error.hidden = false;
                        error.textContent = `「${getName("destination", destinationId)}」（次駅なし）の表示データはありません。`
                    } else if (nextId !== null && !dest.view.small) {
                        error.hidden = false;
                        error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の表示データはありません。`
                    } else if (nextId !== null && !dest.view.small.ja) {
                        error.hidden = false;
                        error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の日本語の表示データはありません。`
                    } else if (nextId !== null && (!dest.view.small.en || dest.view.small.en.data === null)) {
                        error.hidden = false;
                        error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の英語の表示データはありません。`
                    } else {
                        error.hidden = true;
                    }
                }
            });
            document.querySelectorAll("#destinationButtons button").forEach(destinationBtn => {
                if (destinationBtn.textContent.trim() === "横浜・大船" || destinationBtn.textContent.trim() === "aa") {
                    destinationBtn.disabled = (typeId === "item_0006" || typeId === "item_0007");
                }
            });
            container.appendChild(btn);
        });
    }
}
let previousNextId = null;

function createNextModeButtons() {
    const container = document.getElementById("nextModeButtons");
    container.innerHTML = "";
    const nextModeCategory = getCategory("next");
    if (!nextModeCategory) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.nextModeDistinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    normalBtn.textContent = "次駅なし";
    normalBtn.addEventListener ("click", () => {
        setSelected(container, normalBtn);
        if (nextId === null) {
            normalBtn.classList.add("selected");
        }
        displayMode = "normal";
        langIndex = 0;
        nextId = null;
        clickTypeBtn = false;
        const subSelectedNext = container.querySelector("button.sub_selected");
        if (subSelectedNext) subSelectedNext.classList.remove("sub_selected");
        previousNextId = null;
        const nextModeLabel = document.getElementById("nextMode");
        nextModeLabel.textContent = "次駅:なし"
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
        if (destinationId) { 
            const dest = getItem("destination", destinationId);
            const error = document.getElementById("error");
            if (nextId === null && !dest.view.normal) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅なし）の表示データはありません。`
            } else if (nextId !== null && !dest.view.small) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の表示データはありません。`
            } else if (nextId !== null && !dest.view.small.ja) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の日本語の表示データはありません。`
            } else if (nextId !== null && (!dest.view.small.en || dest.view.small.en.data === null)) {
                error.hidden = false;
                error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の英語の表示データはありません。`
            } else {
                error.hidden = true;
            }
        }
    });
    container.appendChild(normalBtn);
    if (config.nextModeDistinction) {
        nextModeCategory.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(item => {
                    const btn = document.createElement("button");
                    btn.dataset.nextId = item.id;
                    if (item.id === nextId) {
                        btn.classList.add("selected");
                    } else if (item.id === previousNextId) {
                        btn.classList.add("sub_selected");
                    }
                    const label =
                        item.view?.normal?.ja?.name ??
                        item.view?.normal?.en?.name ??
                        item.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        const subSelectedNext = container.querySelector("button.sub_selected");
                        if (subSelectedNext) subSelectedNext.classList.remove("sub_selected");
                        previousNextId = null;
                        nextId = item.id;
                        clickTypeBtn = false;
                        const nextModeLabel = document.getElementById("nextMode");
                        const nextModeName = getName("next", nextId)
                        nextModeLabel.textContent = "次駅:" + nextModeName
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸ " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸ " : "▾ ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(item => {
                const btn = document.createElement("button");
                    btn.dataset.nextId = item.id;
                if (item.id === nextId) {
                    btn.classList.add("selected");
                } else if (item.id === previousNextId) {
                    btn.classList.add("sub_selected");
                }
                const label =
                    item.view?.normal?.ja?.name ??
                    item.view?.normal?.en?.name ??
                    item.name ??
                    "no-name";
                btn.textContent = label;
                if (label.length > 6) {
                    btn.style.fontSize = "10px";
                }
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    const subSelectedNext = container.querySelector("button.sub_selected");
                    if (subSelectedNext) subSelectedNext.classList.remove("sub_selected");
                    previousNextId = null;
                    displayMode = "next";
                    langIndex = 0;
                    nextId = item.id;
                    clickTypeBtn = false;
                    const nextModeLabel = document.getElementById("nextMode");
                    const nextModeName = getName("next", nextId)
                    nextModeLabel.textContent = "次駅:" + nextModeName
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                    if (destinationId) { 
                        const dest = getItem("destination", destinationId);
                        const error = document.getElementById("error");
                        if (nextId === null && !dest.view.normal) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅なし）の表示データはありません。`
                        } else if (nextId !== null && !dest.view.small) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の表示データはありません。`
                        } else if (nextId !== null && !dest.view.small.ja) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の日本語の表示データはありません。`
                        } else if (nextId !== null && (!dest.view.small.en || dest.view.small.en.data === null)) {
                            error.hidden = false;
                            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の英語の表示データはありません。`
                        } else {
                            error.hidden = true;
                        }
                    }
                });
            groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("nextModeButtons");
        const category = getCategory("next");
        category?.items.forEach(item => {
            const btn = document.createElement("button");
                    btn.dataset.nextId = item.id;
            if (item.id === nextId) {
                btn.classList.add("selected");
            } else if (item.id === previousNextId) {
                btn.classList.add("sub_selected");
            }
            const label =
                item.view?.normal?.ja?.name ??
                item.view?.normal?.en?.name ??
                item.view?.full?.ja?.name ??
                item.view?.full?.en?.name ??
                item.name ??
                "no-name";
            btn.textContent = label;
            if (label.length > 6) {
                btn.style.fontSize = "10px";
            }
            btn.addEventListener ("click", () => {
                setSelected(container, btn);
                const subSelectedNext = container.querySelector("button.sub_selected");
                if (subSelectedNext) subSelectedNext.classList.remove("sub_selected");
                previousNextId = null;
                displayMode = "next";
                langIndex = 0;
                nextId = item.id;
                clickTypeBtn = false;
                const nextModeLabel = document.getElementById("nextMode");
                const nextModeName = getName("next", nextId)
                nextModeLabel.textContent = "次駅:" + nextModeName
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
            });
            container.appendChild(btn);
        });
    }
}
let previousInformationId = null;

function createInformationButtons() {
    const container = document.getElementById("informationButtons");
    container.innerHTML = "";
    const informationCategory = getCategory("information");
    if (!informationCategory) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.informationDistinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    normalBtn.textContent = "案内なし";
    normalBtn.addEventListener ("click", () => {
        setSelected(container, normalBtn);
        if (informationId === null) {
            normalBtn.classList.add("selected");
        }
        informationId = null;
        clickTypeBtn = false;
        const subSelectedInformation = container.querySelector("button.sub_selected");
        if (subSelectedInformation) subSelectedInformation.classList.remove("sub_selected");
        previousInformationId = null;
        const informationLabel = document.getElementById("information");
        informationLabel.textContent = "案内:なし"
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
    });
    container.appendChild(normalBtn);
    if (config.informationDistinction) {
        informationCategory.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(info => {
                    const btn = document.createElement("button");
                    btn.dataset.informationId = info.id;
                    if (info.id === informationId) {
                        btn.classList.add("selected");
                    } else if (info.id === previousInformationId) {
                        btn.classList.add("sub_selected");
                    }
                    const label =
                        info.view?.full?.ja?.name ??
                        info.view?.full?.en?.name ??
                        info.view?.normal?.ja?.name ??
                        info.view?.normal?.en?.name ??
                        info.view?.small?.ja?.name ??
                        info.view?.small?.en?.name ??
                        info.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        const subSelectedInformation = container.querySelector("button.sub_selected");
                        if (subSelectedInformation) subSelectedInformation.classList.remove("sub_selected");
                        previousInformationId = null;
                        informationId = info.id;
                        clickTypeBtn = false;
                        const informationLabel = document.getElementById("information");
                        const informationName = getName("information", informationId)
                        informationLabel.textContent = "案内:" + informationName
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸ " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸ " : "▾ ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(info => {
                const btn = document.createElement("button");
                    btn.dataset.informationId = info.id;
                if (info.id === informationId) {
                    btn.classList.add("selected");
                } else if (info.id === previousInformationId) {
                    btn.classList.add("sub_selected");
                }
                const label =
                    info.view?.full?.ja?.name ??
                    info.view?.full?.en?.name ??
                    info.view?.normal?.ja?.name ??
                    info.view?.normal?.en?.name ??
                    info.view?.small?.ja?.name ??
                    info.view?.small?.en?.name ??
                    info.view?.small1?.ja?.name ??
                    info.view?.small1?.en?.name ??
                    info.view?.small2?.ja?.name ??
                    info.view?.small2?.en?.name ??
                    info.view?.full_small1?.ja?.name ??
                    info.view?.full_small1?.en?.name ??
                    info.view?.full_small2?.ja?.name ??
                    info.view?.full_small2?.en?.name ??
                    info.name ??
                    "no-name";
                btn.textContent = label;
                if (label.length > 6) {
                    btn.style.fontSize = "10px";
                }
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    const subSelectedInformation = container.querySelector("button.sub_selected");
                    if (subSelectedInformation) subSelectedInformation.classList.remove("sub_selected");
                    previousInformationId = null;
                    informationId = info.id;
                    clickTypeBtn = false;
                    const informationLabel = document.getElementById("information");
                    const informationName = getName("information", informationId)
                    informationLabel.textContent = "案内:" + informationName
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                });
            groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("informationButtons");
        const category = getCategory("information");
        category?.items.forEach(info => {
            const btn = document.createElement("button");
                    btn.dataset.informationId = info.id;
            if (info.id === informationId) {
                btn.classList.add("selected");
            } else if (info.id === previousInformationId) {
                btn.classList.add("sub_selected");
            }
            const label =
                info.view?.full?.ja?.name ??
                info.view?.full?.en?.name ??
                info.view?.normal?.ja?.name ??
                info.view?.normal?.en?.name ??
                info.view?.small?.ja?.name ??
                info.view?.small?.en?.name ??
                info.view?.small1?.ja?.name ??
                info.view?.small1?.en?.name ??
                info.view?.small2?.ja?.name ??
                info.view?.small2?.en?.name ??
                info.view?.full_small1?.ja?.name ??
                info.view?.full_small1?.en?.name ??
                info.view?.full_small2?.ja?.name ??
                info.view?.full_small2?.en?.name ??
                info.name ??
                "no-name";
                btn.textContent = label;
            if (label.length > 6) {
                btn.style.fontSize = "10px";
            }
            btn.addEventListener ("click", () => {
                setSelected(container, btn);
                const previousInformationButton = container.querySelector("button.sub_selected");
                if (previousInformationButton) previousInformationButton.classList.remove("sub_selected");
                previousInformationId = null;
                informationId = info.id;
                clickTypeBtn = false;
                const informationLabel = document.getElementById("information");
                const informationName = getName("information", informationId)
                informationLabel.textContent = "案内:" + informationName
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
            });
            container.appendChild(btn);
        });
    }
}
function createInformation2Buttons() {
    const container = document.getElementById("information2Buttons");
    container.innerHTML = "";
    const information2Category = getCategory("information2");
    if (!information2Category) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.information2Distinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    normalBtn.textContent = "案内2なし";
    normalBtn.addEventListener ("click", () => {
        setSelected(container, normalBtn);
        if (information2Id === null) {
            normalBtn.classList.add("selected");
        }
        information2Id = null;
        clickTypeBtn = false;
        const information2Label = document.getElementById("information2");
        information2Label.textContent = "案内2:なし"
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
    });
    container.appendChild(normalBtn);
    if (config.information2Distinction) {
        information2Category.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(info => {
                    const btn = document.createElement("button");
                    if (info.id === information2Id) {
                        btn.classList.add("selected");
                    }
                    const label =
                        info.view?.full?.ja?.name ??
                        info.view?.full?.en?.name ??
                        info.view?.normal?.ja?.name ??
                        info.view?.normal?.en?.name ??
                        info.view?.small?.ja?.name ??
                        info.view?.small?.en?.name ??
                        info.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        information2Id = info.id;
                        clickTypeBtn = false;
                        const information2Label = document.getElementById("information2");
                        const information2Name = getName("information2", information2Id)
                        information2Label.textContent = "案内2:" + information2Name
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸ " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸ " : "▾ ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(info => {
                const btn = document.createElement("button");
                if (info.id === information2Id) {
                    btn.classList.add("selected");
                }
                const label =
                    info.view?.full?.ja?.name ??
                    info.view?.full?.en?.name ??
                    info.view?.normal?.ja?.name ??
                    info.view?.normal?.en?.name ??
                    info.view?.small?.ja?.name ??
                    info.view?.small?.en?.name ??
                    info.name ??
                    "no-name";
                btn.textContent = label;
                if (label.length > 6) {
                    btn.style.fontSize = "10px";
                }
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    information2Id = info.id;
                    clickTypeBtn = false;
                    const information2Label = document.getElementById("information2");
                    const information2Name = getName("information2", information2Id)
                    information2Label.textContent = "案内2:" + information2Name
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                });
            groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("information2Buttons");
        const category = getCategory("information2");
        category?.items.forEach(info => {
            const btn = document.createElement("button");
            if (info.id === information2Id) {
                btn.classList.add("selected");
            }
            const label =
                info.view?.full?.ja?.name ??
                info.view?.full?.en?.name ??
                info.view?.normal?.ja?.name ??
                info.view?.normal?.en?.name ??
                info.view?.small?.ja?.name ??
                info.view?.small?.en?.name ??
                info.name ??
                "no-name";
                btn.textContent = label;
            if (label.length > 6) {
                btn.style.fontSize = "10px";
            }
            btn.addEventListener ("click", () => {
                setSelected(container, btn);
                information2Id = info.id;
                clickTypeBtn = false;
                const information2Label = document.getElementById("information2");
                const information2Name = getName("information2", information2Id)
                information2Label.textContent = "案内2:" + information2Name
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
            });
            container.appendChild(btn);
        });
    }
}
function createLineButtons() {
    const container = document.getElementById("lineButtons");
    container.innerHTML = "";
    const informationCategory = getCategory("line");
    if (!informationCategory) return;
    const normalBtn = document.createElement("button");
    container.classList.remove("groupedButtons", "normalButtons");
    if (config.lineDistinction) {
        container.classList.add("groupedButtons");
    } else {
        container.classList.add("normalButtons");
    }
    normalBtn.textContent = "路線名なし";
    normalBtn.addEventListener ("click", () => {
        setSelected(container, normalBtn);
        if (lineId === null) {
            btn.classList.add("selected");
        }
        lineId = null;
        clickTypeBtn = false;
        const lineLabel = document.getElementById("line");
        lineLabel.textContent = "路線名:なし"
        frame = 0;
        if (config.setSwitchingTime) {
            setTimeSetting();
        }
        startRenderLoop();
    });
    container.appendChild(normalBtn);
    if (config.lineDistinction) {
        informationCategory.groups.forEach(group => {
            if (group.name === "無表示" || group.id === "__ungrouped__") {
                group.items.forEach(info => {
                    const btn = document.createElement("button");
                    if (info.id === lineId) {
                        btn.classList.add("selected");
                    }
                    const label =
                        info.view?.full?.ja?.name ??
                        info.view?.full?.en?.name ??
                        info.view?.normal?.ja?.name ??
                        info.view?.normal?.en?.name ??
                        info.view?.small?.ja?.name ??
                        info.view?.small?.en?.name ??
                        info.name ??
                        "no-name";
                    btn.textContent = label;
                    btn.addEventListener("click", () => {
                        setSelected(container, btn);
                        lineId = info.id;
                        clickTypeBtn = false;
                        const lineLabel = document.getElementById("line");
                        const lineName = getName("line", lineId)
                        lineLabel.textContent = "路線名:" + lineName
                        frame = 0;
                        if (config.setSwitchingTime) {
                            setTimeSetting();
                        }
                        startRenderLoop();
                    });
                    container.appendChild(btn);
                });
                return;
            }
            const header = document.createElement("div");
            header.className = "groupHeader";
            header.textContent = "▸ " + group.name;
            const groupContainer = document.createElement("div");
            groupContainer.className = "groupButtons";
            groupContainer.hidden = true;
            header.addEventListener("click", () => {
                groupContainer.hidden = !groupContainer.hidden;
                header.textContent =
                    (groupContainer.hidden ? "▸ " : "▾ ") + group.name;
            });
            container.appendChild(header);
            container.appendChild(groupContainer);
            group.items.forEach(info => {
                const btn = document.createElement("button");
                if (info.id === lineId) {
                    btn.classList.add("selected");
                }
                const label =
                    info.view?.full?.ja?.name ??
                    info.view?.full?.en?.name ??
                    info.view?.normal?.ja?.name ??
                    info.view?.normal?.en?.name ??
                    info.view?.small?.ja?.name ??
                    info.view?.small?.en?.name ??
                    info.name ??
                    "no-name";
                if (label.length > 6) {
                    btn.style.fontSize = "10px";
                }
                btn.textContent = label;
                btn.addEventListener("click", () => {
                    setSelected(container, btn);
                    lineId = info.id;
                    clickTypeBtn = false;
                    const lineLabel = document.getElementById("line");
                    const lineName = getName("line", lineId)
                    lineLabel.textContent = "路線名:" + lineName
                    frame = 0;
                    if (config.setSwitchingTime) {
                        setTimeSetting();
                    }
                    startRenderLoop();
                });
            groupContainer.appendChild(btn);
            });
        });
    } else {
        const container = document.getElementById("lineButtons");
        const category = getCategory("line");
        category?.items.forEach(info => {
            const btn = document.createElement("button");
            if (info.id === lineId) {
                btn.classList.add("selected");
            }
            const label =
                info.view?.full?.ja?.name ??
                info.view?.full?.en?.name ??
                info.view?.normal?.ja?.name ??
                info.view?.normal?.en?.name ??
                info.view?.small?.ja?.name ??
                info.view?.small?.en?.name ??
                info.name ??
                "no-name";
            btn.textContent = label;
            if (label.length > 6) {
                btn.style.fontSize = "10px";
            }
            btn.addEventListener ("click", () => {
                setSelected(container, btn);
                lineId = info.id;
                clickTypeBtn = false;
                const lineLabel = document.getElementById("line");
                const lineName = getName("line", lineId)
                lineLabel.textContent = "路線名:" + lineName
                frame = 0;
                if (config.setSwitchingTime) {
                    setTimeSetting();
                }
                startRenderLoop();
            });
            container.appendChild(btn);
        });
    }
}
function setSelected(container, button) {
    container.querySelectorAll("button")
        .forEach(b => b.classList.remove("selected"));
    button.classList.add("selected");
}
function getName(items, itemId) {
    const item = getItem(items, itemId);
    return (
        item.view?.normal?.ja?.name ??
        item.view?.normal2?.ja?.name ??
        item.view?.normal3?.ja?.name ??
        item.view?.normal4?.ja?.name ??
        item.view?.normal5?.ja?.name ??
        item.view?.small?.ja?.name ??
        item.view?.full?.ja?.name ??
        item.view?.small1?.ja?.name ??
        item.view?.small2?.ja?.name ??
        item.view?.full_small?.ja?.name ??
        item.view?.full_small1?.ja?.name ??
        item.view?.full_small2?.ja?.name ??
        ""
    );
}
const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
        if (mutation.attributeName === "hidden") {
            const element = mutation.target;
            if (!element.hidden) {
                resizeButtonText();
                break;
            }
        }
    }
});
observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"]
});
function resizeButtonText() {
    const buttons = document.querySelectorAll("#buttonGroup button");
    buttons.forEach(button => {
        if (button.getBoundingClientRect().width === 0) return;
        const text = button.textContent.trim();
        const buttonWidth = button.getBoundingClientRect().width;
        const maxTextLength = Math.floor((buttonWidth - 12) / 12);
        if (text.length >= maxTextLength) {
            const fontSize = 16 * maxTextLength / text.length;
            button.style.fontSize = Math.max(10, fontSize) + "px";
        } else {
            button.style.fontSize = "16px";
        }
    });
}
function setTimeSetting() {
    if (typeId === null && destinationId === null) {
        document.getElementById("jaTime").hidden = true;
        document.getElementById("enTime").hidden = true;
    } else {
        if (typeId != null) {
            if (config.languageSwitching) {
                document.getElementById("jaTime").hidden = false;
                document.getElementById("enTime").hidden = false;
            } else {
                document.getElementById("jaTime").hidden = false;
            }
        }
        if (destinationId != null) {
            if(config.destinationLanguageSwitching) {
                document.getElementById("jaTime").hidden = false;
                document.getElementById("enTime").hidden = false;
            } else {
                document.getElementById("jaTime").hidden = false;
            }
        }
        if (nextId != null) {
            document.getElementById("jaTime").hidden = false;
            document.getElementById("enTime").hidden = false;
        }
    }
    if (informationId === null) {
        document.getElementById("infoTime").hidden = true;
    } else {
        document.getElementById("infoTime").hidden = false;
    }
    if (carNumberId === null) {
        document.getElementById("carNumberTime").hidden = true;
    } else {
        if (config.hasCarNumberNormal || config.hasCarNumberFull) {
            document.getElementById("carNumberTime").hidden = false;
        } else {
            document.getElementById("carNumberTime").hidden = true;
        }
    }
}
startScrollBtn.addEventListener("click", () => {
    if (!typeId && !destinationId) {
        return;
    }
    if (config.scrollSpeed) {
        scrollSpeed = config.scrollSpeed;
    }
    if (!config.scroll_normal) {
        const type = getItem ("type", typeId);
        if (!isTypeFullScreen(type)) {
            if (renderTimer !== null) {
                clearTimeout(renderTimer);
                renderTimer = null;
            }
            startRenderLoop();
            clickStartScrollBtn = true;
            startScroll();
        } else {
            return;
        }
    } else {
        startDestinationDisplayCycle();
    }
});

function setupVehicleUI() {
    if (config.hasType) {
        document.getElementById("typeGroup").hidden = false;
        createTypeButtons();
    } else {
        document.getElementById("typeGroup").hidden = true;
    }
    if (config.hasDestination) {
        document.getElementById("destinationGroup").hidden = false;
        createDestinationButtons();
    } else {
        document.getElementById("destinationGroup").hidden = true;
    }
    if (config.hasInformation) {
        document.getElementById("informationGroup").hidden = false;
        createInformationButtons();
    } else {
        document.getElementById("informationGroup").hidden = true;
    }
    if (config.hasInformation2) {
        document.getElementById("information2Group").hidden = false;
        createInformation2Buttons();
    } else {
        document.getElementById("information2Group").hidden = true;
    }
    if (config.hasLine) {
        document.getElementById("lineGroup").hidden = false;
        createLineButtons();
    } else {
        document.getElementById("lineGroup").hidden = true;
    }
    if (config.hasNext) {
        document.getElementById("nextModeGroup").hidden = false;
        createNextModeButtons();
    } else {
        document.getElementById("nextModeGroup").hidden = true;
    }
    if (config.hasCarNumber) {
        document.getElementById("carNumberGroup").hidden = false;
        createCarNumberButtons();
    } else {
        document.getElementById("carNumberGroup").hidden = true;
    }
    if (config.hasScroll) {
        document.getElementById("scroll").hidden = false;
    } else {
        document.getElementById("scroll").hidden = true;
    }
    if (config.hasAnimation) {
        document.getElementById("animation").hidden = false;
    } else {
        document.getElementById("animation").hidden = true;
    }
    const label = getName("type", typeId);
    const typeButtons = document.querySelectorAll("#typeButtons button");
    const destinationButtons = document.querySelectorAll("#destinationButtons button");
    const carNumberButtons = document.querySelectorAll("#carNumberButtons button");
    const nextButtons = document.querySelectorAll("#nextModeButtons button");
    const informationButtons = document.querySelectorAll("#informationButtons button");
    const isSpecialType =
        label === "回送" ||
        label === "試運転" ||
        label === "臨時" ||
        label === "団体専用" ||
        label === "快速" ||
        label === "JR";
    const isShiosai =
        label === "特急しおさい" ||
        label === "特急しおさい（総武本線経由）";
    typeButtons.forEach(typeBtn => {
        const typeName = typeBtn.textContent.trim();
        const specialType = typeName === "試運転";
        typeBtn.disabled = specialType;
        if (specialType) {
            setButtonDisabled(
                typeBtn,
                specialType,
                `「${typeName}」の表示データはありません。`
            );
        }
    })
    destinationButtons.forEach(destinationBtn => {
        const destinationName = destinationBtn.textContent.trim();
        const isOfuna = destinationName === "横浜・大船";
        const isOdawara = destinationName === "aa";
        const isNoDestination = destinationName === "行先なし";
        const isSpecialDestination = 
            destinationName === "札幌"
            || destinationName === "伊達紋別"
            || destinationName === "熱郛" 
            || destinationName === "ニセコ"
            || destinationName === "幕別"
            || destinationName === "厚内";
        destinationBtn.disabled =
            isSpecialDestination ||
            (!isNoDestination && (isSpecialType || ((isOfuna || isOdawara) && isShiosai)));
        const cursorLabel = document.getElementById("cursorLabel");
        const cursorLabel3 = document.getElementById("cursorLabel3");
        if ((isOfuna || isOdawara) && isShiosai) {
            if (isOfuna) {
                cursorLabel.textContent = "「特急しおさい横浜・大船行き」は表示できません。"
            } else {
                cursorLabel3.textContent = "「特急しおさい小田原行き」は表示できません。"
            }
        } else if (isSpecialType) {
            setButtonDisabled(
                destinationBtn,
                isSpecialType,
                `「${label}」では行先を表示しません。`
            );
        } else if (isSpecialDestination) {
            setButtonDisabled(
                destinationBtn,
                isSpecialDestination,
                `「${destinationName}」の表示データはありません。`
            );
        }
    });
    carNumberButtons.forEach(carNumberBtn => {
        const isNoCarNumber = carNumberBtn.textContent.trim() === "号車なし";
        carNumberBtn.disabled = !isNoCarNumber && label === "回送";
        const cursorLabel2 = document.getElementById ("cursorLabel2");
        if (label === "回送") {
            cursorLabel2.textContent = `「回送」では号車を表示しません。`
        }
    })
    nextButtons.forEach(nextBtn => {
        const isNoNext = nextBtn.textContent.trim() === "次駅なし";
        nextBtn.disabled = !isNoNext && isSpecialType;
        if (isSpecialType) {
            setButtonDisabled(
                nextBtn,
                isSpecialType,
                `「${label}」では次駅を表示しません。`
            );
        }
    })
    informationButtons.forEach(informationBtn => {
        const isNoInformation = informationBtn.textContent.trim() === "案内なし";
        informationBtn.disabled = !isNoInformation && isSpecialType;
        if (isSpecialType) {
            setButtonDisabled(
                informationBtn,
                isSpecialType,
                `「${label}」では案内を表示しません。`
            );
        }
    });
    const selectedNext = document.querySelector("#nextModeButtons button.selected");
    const selectedInformation = document.querySelector("#informationButtons button.selected");
    if (selectedNext?.disabled) {
        previousNextId = nextId;
        selectedNext.classList.remove("selected");
        selectedNext.classList.add("sub_selected");
        nextId = null;
        displayMode = "normal";
        const nextModeLabel = document.getElementById("nextMode");
        if (nextModeLabel) nextModeLabel.textContent = "次駅:なし";
    }
    if (selectedInformation?.disabled) {
        previousInformationId = informationId;
        selectedInformation.classList.remove("selected");
        selectedInformation.classList.add("sub_selected");
        informationId = null;
        const informationLabel = document.getElementById("information");
        if (informationLabel) informationLabel.textContent = "案内:なし";
    }
    const selectedDestination = document.querySelector("#destinationButtons button.selected");
    const selectedCarNumber = document.querySelector("#carNumberButtons button.selected");
    if (selectedDestination?.disabled) {
        previousDestinationId = destinationId;
        selectedDestination.classList.remove("selected");
        selectedDestination.classList.add("sub_selected");
        destinationId = null;
        const destinationLabel = document.getElementById("destination");
        destinationLabel.textContent = "行先:なし";
        render();
        startRenderLoop();
    }
    if (selectedCarNumber?.disabled) {
        previousCarNumberId = carNumberId
        selectedCarNumber.classList.remove("selected");
        carNumberId = null;
        const carNumberLabel = document.getElementById("carNumber");
        carNumberLabel.textContent = "号車:なし";
        render();
        startRenderLoop();
    }
    if (!isSpecialType && previousNextId !== null && nextId === null) {
        const previousNextButton = [...nextButtons].find(nextBtn =>
            nextBtn.dataset.nextId === String(previousNextId)
        );
        if (previousNextButton && !previousNextButton.disabled) {
            nextId = previousNextId;
            previousNextButton.classList.remove("sub_selected");
            previousNextButton.classList.add("selected");
            displayMode = "next";
            const nextModeLabel = document.getElementById("nextMode");
            if (nextModeLabel) nextModeLabel.textContent = "次駅:" + getName("next", nextId);
            previousNextId = null;
        }
    }
    if (!isSpecialType && previousInformationId !== null && informationId === null) {
        const previousInformationButton = [...informationButtons].find(informationBtn =>
            informationBtn.dataset.informationId === String(previousInformationId)
        );
        if (previousInformationButton && !previousInformationButton.disabled) {
            informationId = previousInformationId;
            previousInformationButton.classList.remove("sub_selected");
            previousInformationButton.classList.add("selected");
            const informationLabel = document.getElementById("information");
            if (informationLabel) informationLabel.textContent = "案内:" + getName("information", informationId);
            previousInformationId = null;
        }
    }
    if (!isSpecialType && !isShiosai && previousDestinationId != null && destinationId === null) {
        destinationId = previousDestinationId;
        const destinationName = getName("destination", destinationId);
        destinationButtons.forEach(destinationBtn => {
            if (destinationBtn.textContent.trim() === destinationName) {
                destinationBtn.classList.add("selected");
                destinationBtn.classList.remove("sub_selected");
            }
        });
        const destinationLabel = document.getElementById("destination");
        destinationLabel.textContent = "行先:" + destinationName;
        previousDestinationId = null;
        render();
        startRenderLoop();
    }
    if (label !== "回送" && previousCarNumberId !== null) {
        carNumberId = previousCarNumberId;
        const carNumberName = getName("carNumber", carNumberId);
        carNumberButtons.forEach(carNumberBtn => {
            if (carNumberBtn.textContent.trim() === carNumberName) {
                carNumberBtn.classList.add("selected");
                carNumberBtn.classList.remove("sub_selected");
            }
        });
        const carNumberLabel = document.getElementById("carNumber");
        carNumberLabel.textContent = "号車:" + carNumberName;
        previousCarNumberId = null;
        render();
        startRenderLoop();
    }
    document.querySelectorAll(".buttonGroup button").forEach(btn => {
        if (btn.textContent === "無表示") {
            btn.remove();
        }
    });

    if (destinationId) { 
        const dest = getItem("destination", destinationId);
        const error = document.getElementById("error");
        if (nextId === null && !dest.view.normal) {
            error.hidden = false;
            error.textContent = `「${getName("destination", destinationId)}」（次駅なし）の表示データはありません。`
        } else if (nextId !== null && !dest.view.small) {
            error.hidden = false;
            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の表示データはありません。`
        } else if (nextId !== null && !dest.view.small.ja) {
            error.hidden = false;
            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の日本語の表示データはありません。`
        } else if (nextId !== null && (!dest.view.small.en || dest.view.small.en.data === null)) {
            error.hidden = false;
            error.textContent = `「${getName("destination", destinationId)}」（次駅あり）の英語の表示データはありません。`
        } else {
            error.hidden = true;
        }
    }

    const verticalSlide = document.getElementById("verticalSlide");

    if (config.hasVerticalSlide === true) {
        if (verticalSlide) {
            verticalSlide.hidden = false;
            const verticalSlideLabel1 = document.getElementById("verticalSlideLabel1");
            const verticalSlideLabel2 = document.getElementById("verticalSlideLabel2");
            if (verticalSlideLabel1) {
                if (config.hasVerticalSlideLabel1) {
                    verticalSlideLabel1.hidden = false;
                } else {
                    verticalSlideLabel1.hidden = true;
                }
            }
            if (verticalSlideLabel2) {
                if (config.hasVerticalSlideLabel2) {
                    verticalSlideLabel2.hidden = false;
                }else {
                    verticalSlideLabel2.hidden = true;
                }
            }
            const verticalSlideCheck = document.getElementById("verticalSlideCheck");
            const verticalSlideCheck2 = document.getElementById("verticalSlideCheck2");
            const choppyScrollCheck = document.getElementById("choppyScrollCheck");
            if (config.verticalSlideCheckChecked) {
                verticalSlideCheck.checked = true;
            } else {
                verticalSlideCheck.checked = false;
            }
            if (config.verticalSlideCheck2Checked) {
                verticalSlideCheck2.checked = true;
            } else {
                verticalSlideCheck2.checked = false;
            }
            if (config.choppyScrollCheckChecked) {
                choppyScrollCheck.checked = true;
                choppyScroll = true;
            } else {
                choppyScrollCheck.checked = false;
                choppyScroll = false;
            }
        }
    } else {
        if (verticalSlide) {
            verticalSlide.hidden = true;
            const verticalSlideLabel1 = document.getElementById("verticalSlideLabel1");
            const verticalSlideLabel2 = document.getElementById("verticalSlideLabel2");
            if (verticalSlideLabel1) {
                verticalSlideLabel1.hidden = true;
            }
            if (verticalSlideLabel2) {
                verticalSlideLabel2.hidden = true;
            }
            const verticalSlideCheck = document.getElementById("verticalSlideCheck");
            const verticalSlideCheck2 = document.getElementById("verticalSlideCheck2");
            const choppyScrollCheck = document.getElementById("choppyScrollCheck");
            choppyScroll = false;
            verticalSlideCheck.checked = false;
            verticalSlideCheck2.checked = false;
            choppyScrollCheck.checked = false;
        }
    }

    const scrollText = document.getElementById("scrollText");
    scrollText.value = config.scrollLabel;


    // 縦スライド設定のイベントは、車両設定の読み込み後に登録する。
    const displayVerticalSlideBtn = document.getElementById("displayVerticalSlideBtn");
    if (displayVerticalSlideBtn) {
        displayVerticalSlideBtn.onclick = null;

        if (config.hasVerticalSlide === true) {
            displayVerticalSlideBtn.onclick = () => {
                const activeConfig = config;
                if (!activeConfig) return;

                isDisplayVerticalSlide = !isDisplayVerticalSlide;
                const verticalSlideCheckbox = document.getElementById("verticalSlideCheckbox");
                if (!verticalSlideCheckbox) return;
                verticalSlideCheckbox.hidden = !isDisplayVerticalSlide;
                displayVerticalSlideBtn.textContent = isDisplayVerticalSlide
                    ? "縦スライド設定を非表示にする"
                    : "縦スライド設定を表示する";

                if (!isDisplayVerticalSlide) return;

                if (vCheck) vCheck.checked = activeConfig.verticalSlideCheckChecked === true;
                if (vCheck2) vCheck2.checked = activeConfig.verticalSlideCheck2Checked === true;
                if (choppyScrollCheck) {
                    choppyScrollCheck.checked = activeConfig.choppyScrollCheckChecked === true;
                    choppyScroll = choppyScrollCheck.checked;
                }
            };
        }
    }
    resizeButtonText();
}

function startDestinationDisplayCycle() {
    if (typeId == null && destinationId == null) return;

    const scrollCheck = document.getElementById("scrollCheck");
    if (!scrollCheck?.checked) return;

    const type = typeId != null ? getItem("type", typeId) : null;
    if (type && isTypeFullScreen(type)) return;

    if (renderTimer !== null) {
        clearTimeout(renderTimer);
        renderTimer = null;
    }

    if (verticalSlideAnimationId !== null) {
        cancelAnimationFrame(verticalSlideAnimationId);
        verticalSlideAnimationId = null;
        isVerticalSliding = false;
    }

    stopScroll();
    clickStartScrollBtn = true;

    buildSceneList();
    buildTypeSceneList();

    destinationCycleNormalScene = sceneList.findIndex(
        s => s.information === "destination" &&
             s.lang === "ja" &&
             s.next !== true
    );

    if (destinationCycleNormalScene < 0) {
        destinationCycleNormalScene = sceneList.findIndex(
            s => s.information === "destination" && s.lang === "ja"
        );
    }

    destinationCycleInfoScene = sceneList.findIndex(
        s => typeof s.information === "string" &&
             s.information.startsWith("information") &&
             s.lang === "ja"
    );

    if (destinationCycleNormalScene < 0) {
        destinationCycleActive = false;
        console.warn("通常の行先表示シーンが見つかりません");
        return;
    }

    destinationCycleActive = true;
    destinationCyclePhase = "normal";
    destinationCycleSmallMode = "destination";

    showDestinationCycleScene(destinationCycleNormalScene);

    renderTimer = setTimeout(() => {
        renderTimer = null;
        if (!destinationCycleActive) return;

        destinationCyclePhase = "scroll";
        destinationCycleSmallMode = "destination";
        informationMode = "destination";
        render();

        renderTimer = setTimeout(() => {
            renderTimer = null;
            if (!destinationCycleActive) return;

            startDestinationCycleSmallSwitch();
            clickStartScrollBtn = true;
            startScroll();
        }, 1500);
    }, 3000);
}

function startDestinationCycleSmallSwitch() {
    if (destinationCycleSmallTimer !== null) {
        clearInterval(destinationCycleSmallTimer);
        destinationCycleSmallTimer = null;
    }

    destinationCycleSmallMode = "destination";

    destinationCycleSmallTimer = setInterval(() => {
        if (
            !destinationCycleActive ||
            destinationCyclePhase !== "scroll" ||
            scrollId === null
        ) {
            clearInterval(destinationCycleSmallTimer);
            destinationCycleSmallTimer = null;
            return;
        }

        if (informationId != null) {
            destinationCycleSmallMode =
                destinationCycleSmallMode === "destination"
                    ? "information"
                    : "destination";
        } else {
            destinationCycleSmallMode = "destination";
        }

        informationMode = destinationCycleSmallMode;
        render();
    }, 3000);
}

function showDestinationCycleScene(index) {
    if (index < 0 || !sceneList[index]) return;

    scene = index;
    typeScene = frame % typeSceneList.length;

    applyScene();
    applyTypeScene();
    render();

    frame++;
}

let renderTimer = null;

function nextScene() {
    if (config.scroll_normal && destinationCycleActive) {
        renderTimer = null;
        if (destinationCyclePhase === "information") {
            destinationCyclePhase = "normal";
            showDestinationCycleScene(destinationCycleNormalScene);
            renderTimer = setTimeout(() => {
                renderTimer = null;
                if (!destinationCycleActive) return;
                destinationCyclePhase = "scroll";
                clickStartScrollBtn = true;
                startScroll();
            }, 3000);
            return;
        }
        return;
    }

    buildSceneList();
    buildTypeSceneList();

    if (sceneList.length === 0) {
        scene = 0;
        typeScene = 0;
        lang = "ja";
        informationMode = "destination";
        showNext = false;
        applyTypeScene();
        render();
        frame++;
        renderTimer = setTimeout(nextScene, getSceneInterval());
        return;
    }

    const oldScene = scene;
    scene = frame % sceneList.length;
    typeScene = frame % typeSceneList.length;
    applyScene();
    applyTypeScene();

    const isSlideValid =
        typeof isVerticalSlideEnabled === "function" &&
        isVerticalSlideEnabled() &&
        sceneList.length > 1 &&
        frame > 0 &&
        oldScene !== scene;

    if (isSlideValid) {
        const fromCanvas = document.createElement("canvas");
        fromCanvas.width = cacheCanvas.width;
        fromCanvas.height = cacheCanvas.height;
        fromCanvas.getContext("2d").drawImage(cacheCanvas, 0, 0);
        render();

        const checkbox = document.getElementById("verticalSlideCheck");
        const checkbox2 = document.getElementById("verticalSlideCheck2");
        if (checkbox2?.checked) {
            startVerticalSlideAnimation2(fromCanvas, cacheCanvas, () => {
                renderTimer = setTimeout(nextScene, 3000);
            });
        } else if (checkbox?.checked) {
            startVerticalSlideAnimation(fromCanvas, cacheCanvas, () => {
                renderTimer = setTimeout(nextScene, 3000);
            });
        }
    } else {
        render();
    }

    frame++;
    if (!isSlideValid) {
        renderTimer = setTimeout(nextScene, getSceneInterval());
    }
}

function getSceneInterval() {
    if (sceneList.length === 0) return 1000;
    let sceneInterval = config.sceneInterval;
    const jaTime = Number(document.querySelector("#jaTime input")?.value || config.jaTime || 3);
    const enTime = Number(document.querySelector("#enTime input")?.value || config.enTime || 3);
    const infoTime = Number(document.querySelector("#infoTime input")?.value || config.infoTime || 3);
    const carNumberTime = Number(document.querySelector("#carNumberTime input")?.value || config.carNumberTime || 3);

    if (config.setSwitchingTime) {
        const currentScene = sceneList[scene];
        if (currentScene.information === "carNumber" || currentScene.information === "carNumber_destination") {
            sceneInterval = carNumberTime * 1000;
        }
        if (currentScene.information === "information") {
            sceneInterval = infoTime * 1000;
        }
        if (currentScene.information === "destination" || currentScene.information === "destination_next") {
            if (currentScene.lang === "ja") sceneInterval = jaTime * 1000;
            if (currentScene.lang === "en") sceneInterval = enTime * 1000;
            if (config.isE259 && hasTypeInformation() && hasTypeInformation2()) {
                if (currentScene.lang === "ja") {
                    if(typeMode === null) {
                        sceneInterval = jaTime * 1000;
                    } else {
                        sceneInterval = enTime * 1000;
                    }
                }
            }
        }
    } else {
        sceneInterval = config.sceneInterval;
    }
    if (config.hasAnimation && nexAnimation === true && informationMode === "animation") {
        const animationNumber = Object.keys(
            getItem("animation", "animation")?.view?.normal || {}
        ).length;
        sceneInterval = (animationNumber - 2) * config.animationInterval + config.firstAnimationInterval + config.lastAnimationInterval;
    }
    return sceneInterval;
}
