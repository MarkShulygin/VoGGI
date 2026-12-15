'use strict';

const PIVOT_STEP = 0.01;
const ANGLE_STEP_DEG = 5;

let pivot = {
    pu: 0.6,
    pv: 0.4,
    angleDeg: 0
};

function wrapUnit(x) {
    return x - Math.floor(x);
}

function clampUnit(x) {
    return Math.min(1, Math.max(0, x));
}

function pivotTexCoord() {
    return [TEX_REPEAT_S * pivot.pv, TEX_REPEAT_T * pivot.pu];
}

function pivotSurfacePoint(h) {
    let u = -h + 2 * h * pivot.pu;
    let v = 2 * Math.PI * pivot.pv;
    let p = topPoint(u, v, h);
    let du = 1e-3;
    let dv = 1e-3;
    let pU = m4.subtractVectors(topPoint(Math.min(u + du, h), v, h), topPoint(Math.max(u - du, -h), v, h));
    let pV = m4.subtractVectors(topPoint(u, v + dv, h), topPoint(u, v - dv, h));
    let n = m4.cross(pV, pU);
    if (m4.length(n) < 1e-9) {
        n = [0, 0, u > 0 ? 1 : -1];
    }
    n = m4.normalize(n);
    return [p[0] + 0.04 * n[0], p[1] + 0.04 * n[1], p[2] + 0.04 * n[2]];
}

function refreshPivotInfo() {
    document.getElementById("pivotU").textContent = pivot.pu.toFixed(2);
    document.getElementById("pivotV").textContent = pivot.pv.toFixed(2);
    document.getElementById("angleValue").textContent = pivot.angleDeg;
    document.getElementById("angleSlider").value = pivot.angleDeg;
}

function setAngle(deg) {
    if (deg > 180) {
        deg -= 360;
    }
    if (deg < -180) {
        deg += 360;
    }
    pivot.angleDeg = deg;
    refreshPivotInfo();
}

function handlePivotKeys(ev) {
    let key = ev.key.toLowerCase();
    if (key === 'a') {
        pivot.pu = clampUnit(pivot.pu - PIVOT_STEP);
    } else if (key === 'd') {
        pivot.pu = clampUnit(pivot.pu + PIVOT_STEP);
    } else if (key === 'w') {
        pivot.pv = wrapUnit(pivot.pv + PIVOT_STEP);
    } else if (key === 's') {
        pivot.pv = wrapUnit(pivot.pv - PIVOT_STEP);
    } else if (key === 'q') {
        setAngle(pivot.angleDeg - ANGLE_STEP_DEG);
        return;
    } else if (key === 'e') {
        setAngle(pivot.angleDeg + ANGLE_STEP_DEG);
        return;
    } else {
        return;
    }
    refreshPivotInfo();
}

function bindPivotControls() {
    window.addEventListener("keydown", handlePivotKeys);
    let slider = document.getElementById("angleSlider");
    slider.addEventListener("input", function() {
        setAngle(parseInt(slider.value));
    });
    refreshPivotInfo();
}
