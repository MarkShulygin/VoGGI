'use strict';

function Model(title) {
    this.title = title;
    this.vbo = gl.createBuffer();
    this.uLines = [];
    this.vLines = [];
    this.uRanges = [];
    this.vRanges = [];

    this.BufferData = function(uSet, vSet) {
        this.uLines = uSet;
        this.vLines = vSet;
        let flat = [];
        this.uRanges = this.packLines(uSet, flat);
        this.vRanges = this.packLines(vSet, flat);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flat), gl.STATIC_DRAW);
    }

    this.packLines = function(lineSet, flat) {
        let ranges = [];
        for (let line of lineSet) {
            ranges.push({ start: flat.length / 3, cnt: line.length / 3 });
            for (let k = 0; k < line.length; k++) {
                flat.push(line[k]);
            }
        }
        return ranges;
    }

    this.Draw = function(uColor, vColor) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        gl.uniform4fv(shProgram.iColor, uColor);
        this.drawRanges(this.uRanges);

        gl.uniform4fv(shProgram.iColor, vColor);
        this.drawRanges(this.vRanges);
    }

    this.drawRanges = function(ranges) {
        for (let r of ranges) {
            gl.drawArrays(gl.LINE_STRIP, r.start, r.cnt);
        }
    }
}

function topPoint(u, v, h) {
    let rad = Math.pow(Math.abs(u) - h, 2);
    return [rad * Math.cos(v), rad * Math.sin(v), u];
}

function buildHummingTop(h, meridianCnt, circleCnt, segs) {
    let uLines = [];
    let vLines = [];

    for (let i = 0; i < meridianCnt; i++) {
        let v = 2 * Math.PI * i / meridianCnt;
        let line = [];
        for (let j = 0; j <= segs; j++) {
            let u = -h + 2 * h * j / segs;
            line.push(...topPoint(u, v, h));
        }
        uLines.push(line);
    }

    for (let i = 1; i < circleCnt; i++) {
        let u = -h + 2 * h * i / circleCnt;
        let line = [];
        for (let j = 0; j <= segs; j++) {
            let v = 2 * Math.PI * j / segs;
            line.push(...topPoint(u, v, h));
        }
        vLines.push(line);
    }

    return { uLines: uLines, vLines: vLines };
}
