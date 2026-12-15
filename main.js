'use strict';

let gl;
let surface;
let shProgram;
let lampProg;
let lampBuf;
let spaceball;

const TOP_H = 1.0;
const LIGHT_RADIUS = 1.7;
const LIGHT_Z = 1.0;
const LIGHT_SPEED = 0.8;

let uGrid = 40;
let vGrid = 40;

function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;
    this.iAttribVertex = -1;
    this.iAttribNormal = -1;
    this.iModelViewMatrix = -1;
    this.iProjectionMatrix = -1;
    this.iNormalMatrix = -1;
    this.iLightPos = -1;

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

function draw() {
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    let projection = m4.perspective(Math.PI / 8, 1, 6, 14);
    let modelView = spaceball.getViewMatrix();

    let rotToZero = m4.axisRotation([0.707, 0.707, 0], 0.7);
    let moveToZero = m4.translation(0, 0, -10);

    let acc0 = m4.multiply(rotToZero, modelView);
    let mvMat = m4.multiply(moveToZero, acc0);

    let lightEye = m4.transformPoint(mvMat, lightPosModel(performance.now() / 1000));

    shProgram.Use();
    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, mvMat);
    gl.uniformMatrix4fv(shProgram.iProjectionMatrix, false, projection);
    gl.uniformMatrix3fv(shProgram.iNormalMatrix, false, normalMat3(mvMat));
    gl.uniform3fv(shProgram.iLightPos, lightEye);
    surface.Draw();

    lampProg.Use();
    gl.uniformMatrix4fv(lampProg.iProjectionMatrix, false, projection);
    gl.bindBuffer(gl.ARRAY_BUFFER, lampBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lightEye), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(lampProg.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(lampProg.iAttribVertex);
    gl.drawArrays(gl.POINTS, 0, 1);
}

function animLoop() {
    draw();
    requestAnimationFrame(animLoop);
}

function rebuildSurface() {
    let mesh = buildHummingTopMesh(TOP_H, uGrid, vGrid);
    surface.BufferData(mesh.posF32, mesh.normF32, mesh.idxU16);
}

function bindSliders() {
    let uSlider = document.getElementById("uSlider");
    let vSlider = document.getElementById("vSlider");
    let uLabel = document.getElementById("uValue");
    let vLabel = document.getElementById("vValue");

    uSlider.value = uGrid;
    vSlider.value = vGrid;
    uLabel.textContent = uGrid;
    vLabel.textContent = vGrid;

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
}

function initGL() {
    let prog = createProgram(gl, vertexShaderSource, fragmentShaderSource);
    shProgram = new ShaderProgram('GouraudTop', prog);
    shProgram.Use();

    shProgram.iAttribVertex     = gl.getAttribLocation(prog, "vertex");
    shProgram.iAttribNormal     = gl.getAttribLocation(prog, "normal");
    shProgram.iModelViewMatrix  = gl.getUniformLocation(prog, "ModelViewMatrix");
    shProgram.iProjectionMatrix = gl.getUniformLocation(prog, "ProjectionMatrix");
    shProgram.iNormalMatrix     = gl.getUniformLocation(prog, "NormalMatrix");
    shProgram.iLightPos         = gl.getUniformLocation(prog, "lightPosEye");

    let lprog = createProgram(gl, lampVertexSource, lampFragmentSource);
    lampProg = new ShaderProgram('Lamp', lprog);
    lampProg.iAttribVertex     = gl.getAttribLocation(lprog, "vertex");
    lampProg.iProjectionMatrix = gl.getUniformLocation(lprog, "ProjectionMatrix");
    lampBuf = gl.createBuffer();

    surface = new Model('ParabolicHummingTop');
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
    bindSliders();
    animLoop();
}
