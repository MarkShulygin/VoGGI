'use strict';

let gl;
let surface;
let shProgram;
let markProg;
let markBuf;
let spaceball;

const TOP_H = 1.0;
const LIGHT_RADIUS = 1.7;
const LIGHT_Z = 1.0;
const LIGHT_SPEED = 0.6;

let uGrid = 60;
let vGrid = 80;
let bumpEnabled = true;
let lightFrozenAt = -1;

function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;
    this.iAttribVertex = -1;
    this.iAttribNormal = -1;
    this.iAttribTangent = -1;
    this.iAttribTexCoord = -1;
    this.iModelViewMatrix = -1;
    this.iProjectionMatrix = -1;
    this.iNormalMatrix = -1;
    this.iLightPos = -1;
    this.iDiffuseMap = -1;
    this.iSpecularMap = -1;
    this.iNormalMap = -1;
    this.iBumpOn = -1;
    this.iPivotUV = -1;
    this.iTexAngle = -1;
    this.iPointSize = -1;
    this.iMarkColor = -1;

    this.Use = function() {
        gl.useProgram(this.prog);
    }
}

function normalMat3(mv) {
    let invT = m4.transpose(m4.inverse(mv));
    return new Float32Array([
        invT[0], invT[1], invT[2],
        invT[4], invT[5], invT[6],
        invT[8], invT[9], invT[10]
    ]);
}

function lightPosModel(timeSec) {
    let ang = timeSec * LIGHT_SPEED;
    return [LIGHT_RADIUS * Math.cos(ang), LIGHT_RADIUS * Math.sin(ang), LIGHT_Z];
}

function drawMarker(projection, eyePoint, size, rgba, depthOn) {
    markProg.Use();
    gl.uniformMatrix4fv(markProg.iProjectionMatrix, false, projection);
    gl.uniform1f(markProg.iPointSize, size);
    gl.uniform4fv(markProg.iMarkColor, rgba);
    gl.bindBuffer(gl.ARRAY_BUFFER, markBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(eyePoint), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(markProg.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(markProg.iAttribVertex);
    if (!depthOn) {
        gl.disable(gl.DEPTH_TEST);
    }
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.enable(gl.DEPTH_TEST);
}

function draw() {
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    let projection = m4.perspective(Math.PI / 8, 1, 6, 14);
    let modelView = spaceball.getViewMatrix();

    let rotToZero = m4.axisRotation([0.707, 0.707, 0], 0.7);
    let moveToZero = m4.translation(0, 0, -10);

    let acc0 = m4.multiply(rotToZero, modelView);
    let mvMat = m4.multiply(moveToZero, acc0);

    let tSec = lightFrozenAt >= 0 ? lightFrozenAt : performance.now() / 1000;
    let lightEye = m4.transformPoint(mvMat, lightPosModel(tSec));

    shProgram.Use();
    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, mvMat);
    gl.uniformMatrix4fv(shProgram.iProjectionMatrix, false, projection);
    gl.uniformMatrix3fv(shProgram.iNormalMatrix, false, normalMat3(mvMat));
    gl.uniform3fv(shProgram.iLightPos, lightEye);
    gl.uniform1i(shProgram.iDiffuseMap, 0);
    gl.uniform1i(shProgram.iSpecularMap, 1);
    gl.uniform1i(shProgram.iNormalMap, 2);
    gl.uniform1f(shProgram.iBumpOn, bumpEnabled ? 1.0 : 0.0);
    gl.uniform2fv(shProgram.iPivotUV, pivotTexCoord());
    gl.uniform1f(shProgram.iTexAngle, pivot.angleDeg * Math.PI / 180);
    surface.Draw();

    let pivotEye = m4.transformPoint(mvMat, pivotSurfacePoint(TOP_H));
    drawMarker(projection, pivotEye, 14, [0.2, 1.0, 0.3, 1.0], false);
    drawMarker(projection, lightEye, 10, [1.0, 1.0, 0.6, 1.0], true);
}

function animLoop() {
    draw();
    requestAnimationFrame(animLoop);
}

function rebuildSurface() {
    surface.BufferData(buildHummingTopMesh(TOP_H, uGrid, vGrid));
}

function bindControls() {
    let uSlider = document.getElementById("uSlider");
    let vSlider = document.getElementById("vSlider");
    let uLabel = document.getElementById("uValue");
    let vLabel = document.getElementById("vValue");
    let bumpBox = document.getElementById("bumpToggle");
    let freezeBox = document.getElementById("freezeToggle");

    uSlider.value = uGrid;
    vSlider.value = vGrid;
    uLabel.textContent = uGrid;
    vLabel.textContent = vGrid;
    bumpBox.checked = bumpEnabled;

    uSlider.addEventListener("input", function() {
        uGrid = parseInt(uSlider.value);
        uLabel.textContent = uGrid;
        rebuildSurface();
    });
    vSlider.addEventListener("input", function() {
        vGrid = parseInt(vSlider.value);
        vLabel.textContent = vGrid;
        rebuildSurface();
    });
    bumpBox.addEventListener("change", function() {
        bumpEnabled = bumpBox.checked;
    });
    freezeBox.addEventListener("change", function() {
        lightFrozenAt = freezeBox.checked ? performance.now() / 1000 : -1;
    });
}

function initGL() {
    let prog = createProgram(gl, vertexShaderSource, fragmentShaderSource);
    shProgram = new ShaderProgram('TexturedTop', prog);
    shProgram.Use();

    shProgram.iAttribVertex     = gl.getAttribLocation(prog, "vertex");
    shProgram.iAttribNormal     = gl.getAttribLocation(prog, "normal");
    shProgram.iAttribTangent    = gl.getAttribLocation(prog, "tangent");
    shProgram.iAttribTexCoord   = gl.getAttribLocation(prog, "texCoord");
    shProgram.iModelViewMatrix  = gl.getUniformLocation(prog, "ModelViewMatrix");
    shProgram.iProjectionMatrix = gl.getUniformLocation(prog, "ProjectionMatrix");
    shProgram.iNormalMatrix     = gl.getUniformLocation(prog, "NormalMatrix");
    shProgram.iLightPos         = gl.getUniformLocation(prog, "lightPosEye");
    shProgram.iDiffuseMap       = gl.getUniformLocation(prog, "diffuseMap");
    shProgram.iSpecularMap      = gl.getUniformLocation(prog, "specularMap");
    shProgram.iNormalMap        = gl.getUniformLocation(prog, "normalMap");
    shProgram.iBumpOn           = gl.getUniformLocation(prog, "bumpOn");
    shProgram.iPivotUV          = gl.getUniformLocation(prog, "pivotUV");
    shProgram.iTexAngle         = gl.getUniformLocation(prog, "texAngle");

    let mprog = createProgram(gl, markerVertexSource, markerFragmentSource);
    markProg = new ShaderProgram('Marker', mprog);
    markProg.iAttribVertex     = gl.getAttribLocation(mprog, "vertex");
    markProg.iProjectionMatrix = gl.getUniformLocation(mprog, "ProjectionMatrix");
    markProg.iPointSize        = gl.getUniformLocation(mprog, "pointSize");
    markProg.iMarkColor        = gl.getUniformLocation(mprog, "markColor");
    markBuf = gl.createBuffer();

    surface = new Model('ParabolicHummingTop');
    surface.texDiffuse  = loadTex("./textures/diffuse.png",  [200, 90, 60, 255]);
    surface.texSpecular = loadTex("./textures/specular.png", [128, 128, 128, 255]);
    surface.texNormal   = loadTex("./textures/normal.png",   [128, 128, 255, 255]);
    rebuildSurface();

    gl.enable(gl.DEPTH_TEST);
}

function createProgram(gl, vShader, fShader) {
    let vsh = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vsh, vShader);
    gl.compileShader(vsh);
    if (!gl.getShaderParameter(vsh, gl.COMPILE_STATUS)) {
        throw new Error("Error in vertex shader:  " + gl.getShaderInfoLog(vsh));
    }
    let fsh = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if (!gl.getShaderParameter(fsh, gl.COMPILE_STATUS)) {
        throw new Error("Error in fragment shader:  " + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog, vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error("Link error in program:  " + gl.getProgramInfoLog(prog));
    }
    return prog;
}

function init() {
    let canvas;
    try {
        canvas = document.getElementById("webglcanvas");
        gl = canvas.getContext("webgl");
        if (!gl) {
            throw "Browser does not support WebGL";
        }
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not get a WebGL graphics context.</p>";
        return;
    }
    try {
        initGL();
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not initialize the WebGL graphics context: " + e + "</p>";
        return;
    }

    spaceball = new TrackballRotator(canvas, draw, 0);
    bindControls();
    bindPivotControls();
    animLoop();
}
