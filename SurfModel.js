'use strict';

function Vtx(p) {
    this.p = p;
    this.normal = [0, 0, 0];
    this.tris = [];
}

function Tri(i0, i1, i2) {
    this.i0 = i0;
    this.i1 = i1;
    this.i2 = i2;
    this.unitNorm = [0, 0, 0];
    this.area = 0;
}

function Model(title) {
    this.title = title;
    this.posBuf = gl.createBuffer();
    this.normBuf = gl.createBuffer();
    this.idxBuf = gl.createBuffer();
    this.idxCount = 0;

    this.BufferData = function(posF32, normF32, idxU16) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, posF32, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
        gl.bufferData(gl.ARRAY_BUFFER, normF32, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxU16, gl.STATIC_DRAW);

        this.idxCount = idxU16.length;
    }

    this.Draw = function() {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
        gl.vertexAttribPointer(shProgram.iAttribNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribNormal);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
        gl.drawElements(gl.TRIANGLES, this.idxCount, gl.UNSIGNED_SHORT, 0);
    }
}

function topPoint(u, v, h) {
    let rad = Math.pow(Math.abs(u) - h, 2);
    return [rad * Math.cos(v), rad * Math.sin(v), u];
}

function addTri(verts, tris, a, b, c) {
    let t = new Tri(a, b, c);
    let k = tris.length;
    tris.push(t);
    verts[a].tris.push(k);
    verts[b].tris.push(k);
    verts[c].tris.push(k);
}

function calcFacet(verts, t) {
    let p0 = verts[t.i0].p;
    let p1 = verts[t.i1].p;
    let p2 = verts[t.i2].p;
    let e1 = m4.subtractVectors(p1, p0);
    let e2 = m4.subtractVectors(p2, p0);
    let crs = m4.cross(e1, e2);
    let len = m4.length(crs);
    t.area = 0.5 * len;
    t.unitNorm = len > 1e-12 ? [crs[0] / len, crs[1] / len, crs[2] / len] : [0, 0, 0];
}

function areaWeightedNormal(verts, tris, vi) {
    let sum = [0, 0, 0];
    for (let k of verts[vi].tris) {
        let t = tris[k];
        sum[0] += t.unitNorm[0] * t.area;
        sum[1] += t.unitNorm[1] * t.area;
        sum[2] += t.unitNorm[2] * t.area;
    }
    if (m4.length(sum) < 1e-12) {
        return [0, 0, verts[vi].p[2] > 0 ? 1 : -1];
    }
    return m4.normalize(sum);
}

function buildHummingTopMesh(h, uSteps, vSteps) {
    let verts = [];
    let tris = [];

    for (let i = 0; i <= uSteps; i++) {
        let u = -h + 2 * h * i / uSteps;
        for (let j = 0; j < vSteps; j++) {
            let v = 2 * Math.PI * j / vSteps;
            verts.push(new Vtx(topPoint(u, v, h)));
        }
    }

    for (let i = 0; i < uSteps; i++) {
        for (let j = 0; j < vSteps; j++) {
            let jn = (j + 1) % vSteps;
            let a = i * vSteps + j;
            let b = (i + 1) * vSteps + j;
            let c = i * vSteps + jn;
            let d = (i + 1) * vSteps + jn;
            addTri(verts, tris, a, c, b);
            addTri(verts, tris, c, d, b);
        }
    }

    for (let t of tris) {
        calcFacet(verts, t);
    }
    for (let vi = 0; vi < verts.length; vi++) {
        verts[vi].normal = areaWeightedNormal(verts, tris, vi);
    }

    let posF32 = new Float32Array(verts.length * 3);
    let normF32 = new Float32Array(verts.length * 3);
    for (let vi = 0; vi < verts.length; vi++) {
        posF32.set(verts[vi].p, vi * 3);
        normF32.set(verts[vi].normal, vi * 3);
    }

    let idxU16 = new Uint16Array(tris.length * 3);
    for (let k = 0; k < tris.length; k++) {
        idxU16[k * 3 + 0] = tris[k].i0;
        idxU16[k * 3 + 1] = tris[k].i1;
        idxU16[k * 3 + 2] = tris[k].i2;
    }

    return { posF32: posF32, normF32: normF32, idxU16: idxU16 };
}
