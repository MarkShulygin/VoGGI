'use strict';

const TEX_REPEAT_S = 4;
const TEX_REPEAT_T = 2;

function Vtx(p, uv, weldKey) {
    this.p = p;
    this.uv = uv;
    this.weldKey = weldKey;
    this.tris = [];
}

function Tri(i0, i1, i2) {
    this.i0 = i0;
    this.i1 = i1;
    this.i2 = i2;
    this.unitNorm = [0, 0, 0];
    this.unitTan = [0, 0, 0];
    this.unitBitan = [0, 0, 0];
    this.area = 0;
}

function Model(title) {
    this.title = title;
    this.posBuf = gl.createBuffer();
    this.normBuf = gl.createBuffer();
    this.tanBuf = gl.createBuffer();
    this.uvBuf = gl.createBuffer();
    this.idxBuf = gl.createBuffer();
    this.idxCount = 0;

    this.texDiffuse = null;
    this.texSpecular = null;
    this.texNormal = null;

    this.BufferData = function(mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.posF32, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.normF32, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.tanBuf);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.tanF32, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.uvF32, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idxU16, gl.STATIC_DRAW);

        this.idxCount = mesh.idxU16.length;
    }

    this.bindAttr = function(buf, loc, size) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(loc);
    }

    this.Draw = function() {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texDiffuse);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.texSpecular);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.texNormal);

        this.bindAttr(this.posBuf, shProgram.iAttribVertex, 3);
        this.bindAttr(this.normBuf, shProgram.iAttribNormal, 3);
        this.bindAttr(this.tanBuf, shProgram.iAttribTangent, 4);
        this.bindAttr(this.uvBuf, shProgram.iAttribTexCoord, 2);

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

function unitOrZero(vec) {
    let len = m4.length(vec);
    return len > 1e-12 ? [vec[0] / len, vec[1] / len, vec[2] / len] : [0, 0, 0];
}

function calcFacet(verts, t) {
    let A = verts[t.i0];
    let B = verts[t.i1];
    let C = verts[t.i2];

    let e1 = m4.subtractVectors(B.p, A.p);
    let e2 = m4.subtractVectors(C.p, A.p);
    let crs = m4.cross(e1, e2);
    t.area = 0.5 * m4.length(crs);
    t.unitNorm = unitOrZero(crs);

    let ds1 = B.uv[0] - A.uv[0];
    let dt1 = B.uv[1] - A.uv[1];
    let ds2 = C.uv[0] - A.uv[0];
    let dt2 = C.uv[1] - A.uv[1];
    let det = ds1 * dt2 - ds2 * dt1;
    if (Math.abs(det) < 1e-12) {
        return;
    }
    let r = 1.0 / det;
    t.unitTan = unitOrZero([
        (e1[0] * dt2 - e2[0] * dt1) * r,
        (e1[1] * dt2 - e2[1] * dt1) * r,
        (e1[2] * dt2 - e2[2] * dt1) * r
    ]);
    t.unitBitan = unitOrZero([
        (e2[0] * ds1 - e1[0] * ds2) * r,
        (e2[1] * ds1 - e1[1] * ds2) * r,
        (e2[2] * ds1 - e1[2] * ds2) * r
    ]);
}

function accumulateWelded(verts, tris) {
    let sums = new Map();
    for (let t of tris) {
        for (let vi of [t.i0, t.i1, t.i2]) {
            let key = verts[vi].weldKey;
            if (!sums.has(key)) {
                sums.set(key, { n: [0, 0, 0], t: [0, 0, 0], b: [0, 0, 0] });
            }
            let s = sums.get(key);
            for (let c = 0; c < 3; c++) {
                s.n[c] += t.unitNorm[c] * t.area;
                s.t[c] += t.unitTan[c] * t.area;
                s.b[c] += t.unitBitan[c] * t.area;
            }
        }
    }
    return sums;
}

function buildHummingTopMesh(h, uSteps, vSteps) {
    let verts = [];
    let tris = [];
    let cols = vSteps + 1;

    for (let i = 0; i <= uSteps; i++) {
        let u = -h + 2 * h * i / uSteps;
        for (let j = 0; j <= vSteps; j++) {
            let v = 2 * Math.PI * j / vSteps;
            let uv = [TEX_REPEAT_S * j / vSteps, TEX_REPEAT_T * i / uSteps];
            verts.push(new Vtx(topPoint(u, v, h), uv, i * vSteps + (j % vSteps)));
        }
    }

    for (let i = 0; i < uSteps; i++) {
        for (let j = 0; j < vSteps; j++) {
            let a = i * cols + j;
            let b = (i + 1) * cols + j;
            let c = i * cols + j + 1;
            let d = (i + 1) * cols + j + 1;
            addTri(verts, tris, a, c, b);
            addTri(verts, tris, c, d, b);
        }
    }

    for (let t of tris) {
        calcFacet(verts, t);
    }
    let sums = accumulateWelded(verts, tris);

    let posF32 = new Float32Array(verts.length * 3);
    let normF32 = new Float32Array(verts.length * 3);
    let tanF32 = new Float32Array(verts.length * 4);
    let uvF32 = new Float32Array(verts.length * 2);

    for (let vi = 0; vi < verts.length; vi++) {
        let s = sums.get(verts[vi].weldKey);
        let n = unitOrZero(s.n);
        if (m4.length(n) < 0.5) {
            n = [0, 0, verts[vi].p[2] > 0 ? 1 : -1];
        }
        let t = unitOrZero(s.t);
        if (m4.length(t) < 0.5) {
            t = [1, 0, 0];
        }
        let hand = m4.dot(m4.cross(n, t), s.b) < 0 ? -1 : 1;

        posF32.set(verts[vi].p, vi * 3);
        normF32.set(n, vi * 3);
        tanF32.set([t[0], t[1], t[2], hand], vi * 4);
        uvF32.set(verts[vi].uv, vi * 2);
    }

    let idxU16 = new Uint16Array(tris.length * 3);
    for (let k = 0; k < tris.length; k++) {
        idxU16[k * 3 + 0] = tris[k].i0;
        idxU16[k * 3 + 1] = tris[k].i1;
        idxU16[k * 3 + 2] = tris[k].i2;
    }

    return { posF32: posF32, normF32: normF32, tanF32: tanF32, uvF32: uvF32, idxU16: idxU16 };
}
