const TankModelKit = (() => {
const mk=(g,mat,x=0,y=0,z=0)=>{let f;if(mat&&mat.isMaterial)f=mat.clone();else if(typeof mat==='number')f=new T.MeshStandardMaterial({color:mat,roughness:.88,metalness:.12});else f=new T.MeshStandardMaterial({color:0x363a33,roughness:.88,metalness:.12});const m=new T.Mesh(g,f);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m};
        const ext = (pts, depth, bevel = 0) => {
          const s = new T.Shape();
          pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
          return new T.ExtrudeGeometry(s, {
            depth,
            bevelEnabled: bevel > 0,
            bevelSize: bevel,
            bevelThickness: bevel,
            bevelSegments: 2,
          });
        };

        const smoothLoop = (pts, per = 6) => {
          const n = pts.length, out = [];
          for (let i = 0; i < n; i++) {
            const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
            for (let k = 0; k < per; k++) {
              const t = k / per, t2 = t * t, t3 = t2 * t;
              out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t +
                (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 +
                (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
            }
          }
          return out;
        };

        const loftShell = (outline, rows, cx, cz, domeRise) => {
          const n = outline.length, pos = [], uvs = [], side = [], cap = [];
          rows.forEach(([y, sc]) => outline.forEach(([x, z]) => {
            const px = cx + (x - cx) * sc, pz = cz + (z - cz) * sc;
            pos.push(px, y, pz);
            uvs.push(px * 0.55 + y * 0.2, pz * 0.55 + y * 0.2);
          }));
          pos.push(cx, rows[rows.length - 1][0] + domeRise, cz);
          uvs.push(cx * 0.55, cz * 0.55);
          const c = rows.length * n;
          for (let j = 0; j < rows.length - 1; j++) {
            for (let i = 0; i < n; i++) {
              const a = j * n + i, b = j * n + ((i + 1) % n), a2 = (j + 1) * n + i, b2 = (j + 1) * n + ((i + 1) % n);
              side.push(a, a2, b, b, a2, b2);
            }
          }
          const last = (rows.length - 1) * n;
          for (let i = 0; i < n; i++) cap.push(last + i, c, last + ((i + 1) % n));
          const nrm = (tri) => {
            const v = (k) => new T.Vector3(pos[tri[k] * 3], pos[tri[k] * 3 + 1], pos[tri[k] * 3 + 2]);
            const a = v(0), b = v(1), d = v(2);
            return b.sub(a).cross(d.sub(a));
          };
          if (nrm(side.slice(0, 3)).dot(new T.Vector3(pos[0] - cx, 0, pos[2] - cz)) < 0) {
            for (let i = 0; i < side.length; i += 3) { const t = side[i + 1]; side[i + 1] = side[i + 2]; side[i + 2] = t; }
          }
          if (nrm(cap.slice(0, 3)).y < 0) {
            for (let i = 0; i < cap.length; i += 3) { const t = cap[i + 1]; cap[i + 1] = cap[i + 2]; cap[i + 2] = t; }
          }
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
          g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
          g.setIndex(side.concat(cap));
          g.computeVertexNormals();
          return g;
        };

        // 512x512 Procedural PBR armor maps: Albedo + Bump + Roughness
        const makeArmorMaps = (baseHex, { weathering = 0.16, castIron = false, zimmerit = false, rivets = false, camo = false } = {}) => {
          const size = 512;
          const c = document.createElement('canvas');
          const b = document.createElement('canvas');
          const r = document.createElement('canvas');
          c.width = c.height = b.width = b.height = r.width = r.height = size;
          const ctx = c.getContext('2d');
          const bctx = b.getContext('2d');
          const rctx = r.getContext('2d');

          const base = new T.Color(baseHex);
          ctx.fillStyle = '#' + base.getHexString();
          ctx.fillRect(0, 0, size, size);
          bctx.fillStyle = '#808080';
          bctx.fillRect(0, 0, size, size);
          rctx.fillStyle = '#d0d0d0';
          rctx.fillRect(0, 0, size, size);

          try {
            if (camo) {
              const camoPatches = [
                { color: '#4c5b37', alpha: 0.68, count: 9, rx: 104, ry: 44 },
                { color: '#6b3a2c', alpha: 0.58, count: 7, rx: 84, ry: 36 },
              ];
              camoPatches.forEach((p, idx) => {
                ctx.save();
                ctx.fillStyle = p.color;
                ctx.globalAlpha = p.alpha;
                for (let k = 0; k < p.count; k++) {
                  const seed = idx * 31 + k * 17;
                  const cx = (((Math.sin(seed * 12.9898) * 43758.5453) % 1) + 1) % 1 * size;
                  const cy = (((Math.sin(seed * 78.233) * 43758.5453) % 1) + 1) % 1 * size;
                  const rx = p.rx * (0.7 + ((seed * 7) % 10) * 0.06);
                  const ry = p.ry * (0.7 + ((seed * 13) % 10) * 0.06);
                  const rot = (seed * 3.1) % PI;
                  for (const ox of [-size, 0, size]) {
                    for (const oy of [-size, 0, size]) {
                      ctx.beginPath();
                      ctx.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, PI * 2);
                      ctx.fill();
                    }
                  }
                }
                ctx.restore();
              });
            }

            if (!castIron) {
              ctx.strokeStyle = 'rgba(0,0,0,0.24)';
              ctx.lineWidth = 3;
              bctx.strokeStyle = '#404040';
              bctx.lineWidth = 3;
              rctx.strokeStyle = '#888888';
              rctx.lineWidth = 3;
              ctx.strokeRect(3, 3, size - 6, size - 6);
              bctx.strokeRect(3, 3, size - 6, size - 6);
              rctx.strokeRect(3, 3, size - 6, size - 6);

              ctx.beginPath();
              ctx.moveTo(0, size * 0.5); ctx.lineTo(size, size * 0.5);
              ctx.moveTo(size * 0.5, 0); ctx.lineTo(size * 0.5, size);
              ctx.stroke();

              bctx.strokeStyle = '#a8a8a8';
              bctx.lineWidth = 1.8;
              for (let i = 0; i < size; i += 8) {
                bctx.beginPath();
                bctx.arc(i, size * 0.5, 2.2, 0, PI);
                bctx.stroke();
              }
            }

            const count = castIron ? 12000 : 6200;
            for (let i = 0; i < count; i++) {
              const px = Math.random() * size;
              const py = Math.random() * size;
              const sz = castIron ? (1 + Math.random() * 3.0) : (1 + Math.random() * 2.4);
              const bright = Math.random() > 0.5;
              ctx.fillStyle = bright
                ? `rgba(136,132,110,${weathering * 0.22})`
                : `rgba(10,12,8,${weathering * 0.50})`;
              ctx.fillRect(px, py, sz, sz);
              const bv = bright ? (castIron ? 190 : 152) : (castIron ? 64 : 102);
              bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
              bctx.fillRect(px, py, sz, sz);
              if (!bright && Math.random() < 0.22) {
                rctx.fillStyle = '#e6e6e6';
                rctx.fillRect(px, py, sz * 1.4, sz * 1.4);
              }
            }

            for (let i = 0; i < 42; i++) {
              const sx = Math.random() * size;
              const sy = Math.random() * size * 0.55;
              const sh = 36 + Math.random() * 140;
              const isRust = Math.random() < 0.35;
              const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
              g.addColorStop(0, isRust ? `rgba(110,56,28,${0.26 * weathering * 2})` : `rgba(18,16,12,${0.20 * weathering})`);
              g.addColorStop(1, 'rgba(18,16,12,0)');
              ctx.fillStyle = g;
              ctx.fillRect(sx, sy, 1.5 + Math.random() * 2.5, sh);
            }

            for (let i = 0; i < 84; i++) {
              const edge = Math.random() > 0.5;
              const px = edge ? Math.random() * size : (Math.random() > 0.5 ? 2 : size - 8);
              const py = edge ? (Math.random() > 0.5 ? 2 : size - 8) : Math.random() * size;
              ctx.fillStyle = 'rgba(122,126,132,0.48)';
              ctx.fillRect(px, py, 2 + Math.random() * 6, 2 + Math.random() * 3);
              rctx.fillStyle = '#484848';
              rctx.fillRect(px, py, 2 + Math.random() * 6, 2 + Math.random() * 3);
            }

            if (rivets) {
              ctx.fillStyle = 'rgba(0,0,0,0.34)';
              bctx.fillStyle = '#dcdcdc';
              for (let x = 22; x < size; x += 40) {
                for (const ry of [14, size - 14]) {
                  ctx.beginPath(); ctx.arc(x, ry, 3.2, 0, PI * 2); ctx.fill();
                  bctx.beginPath(); bctx.arc(x, ry, 3.2, 0, PI * 2); bctx.fill();
                }
              }
            }

            if (zimmerit) {
              for (let y = 0; y < size; y += 8) {
                ctx.fillStyle = 'rgba(0,0,0,0.065)';
                ctx.fillRect(0, y, size, 2.5);
                ctx.fillStyle = 'rgba(255,245,220,0.045)';
                ctx.fillRect(0, y + 2.5, size, 2.5);
                bctx.fillStyle = '#525252';
                bctx.fillRect(0, y, size, 3.2);
                bctx.fillStyle = '#b4b4b4';
                bctx.fillRect(0, y + 3.2, size, 3.2);
              }
            }
          } catch (_texErr) {
            // Fall back to solid base canvas
          }

          const wrap = (t) => {
            t.wrapS = t.wrapT = T.RepeatWrapping;
            t.repeat.set(2, 2);
            return t;
          };
          const map = wrap(new T.CanvasTexture(c));
          map.encoding = T.LinearEncoding;
          const bumpMap = wrap(new T.CanvasTexture(b));
          const roughnessMap = wrap(new T.CanvasTexture(r));
          return { map, bumpMap, roughnessMap };
        };

        const makeTrackTexture = (tileRepeat = 24) => {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 64;
          const x = c.getContext('2d');
          x.fillStyle = '#121311';
          x.fillRect(0, 0, 64, 64);
          for (let u = 0; u < 64; u += 16) {
            x.fillStyle = '#090a08';
            x.fillRect(u, 0, 3, 64);
            x.fillStyle = '#3d3f39';
            x.fillRect(u + 1, 2, 2, 60);
            x.fillStyle = '#252722';
            x.fillRect(u + 3, 3, 11, 23);
            x.fillRect(u + 3, 38, 11, 23);
            x.fillStyle = '#3b2e22';
            x.fillRect(u + 4, 24, 9, 4);
            x.fillRect(u + 4, 36, 9, 4);
            x.fillStyle = '#52564e';
            x.fillRect(u + 6, 29, 6, 6);
          }
          const t = new T.CanvasTexture(c);
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.repeat.set(tileRepeat, 1);
          t.encoding = T.LinearEncoding;
          return t;
        };

        const __mc={};const cachedMaps=(h,o)=>{const k=h+JSON.stringify(o);return __mc[k]||(__mc[k]=makeArmorMaps(h,o))};
        const makeArmorMat = (hex, opts = {}) => {
          const { roughness = 1.0, metalness = 0.14, bumpScale = 0.024, ...mapOpts } = opts;
          try {
            const { map, bumpMap, roughnessMap } = cachedMaps(hex, mapOpts);
            return new T.MeshStandardMaterial({ map, bumpMap, roughnessMap, bumpScale, roughness, metalness });
          } catch (_matErr) {
            return new T.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness });
          }
        };

        const makeSharedMats = () => ({
          canvas: new T.MeshStandardMaterial({ color: 0x6f684e, roughness: 0.94, metalness: 0.03 }),
          leather: new T.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.78, metalness: 0.08 }),
          wood: new T.MeshStandardMaterial({ color: 0x5c3f28, roughness: 0.92, metalness: 0.04 }),
          steel: new T.MeshStandardMaterial({ color: 0x4b5054, roughness: 0.56, metalness: 0.72 }),
          wornSteel: new T.MeshStandardMaterial({ color: 0x7e858b, roughness: 0.36, metalness: 0.86 }),
          dark: new T.MeshStandardMaterial({ color: 0x1c1e1d, roughness: 0.84, metalness: 0.25 }),
          soot: new T.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.96, metalness: 0.08 }),
          muzzleTipMat: new T.MeshStandardMaterial({ color: 0x111213, roughness: 0.78, metalness: 0.45 }),
          rubber: new T.MeshStandardMaterial({ color: 0x171817, roughness: 0.94, metalness: 0.05 }),
          gunMat: new T.MeshStandardMaterial({ color: 0x2a2d2b, roughness: 0.50, metalness: 0.78 }),
          breechMat: new T.MeshStandardMaterial({ color: 0x3b3f3c, roughness: 0.56, metalness: 0.70 }),
          opticMat: new T.MeshStandardMaterial({ color: 0x294c64, roughness: 0.18, metalness: 0.72 }),
          lensMat: new T.MeshStandardMaterial({ color: 0xdce6e0, emissive: 0x3a3220, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.2 }),
          brassMat: new T.MeshStandardMaterial({ color: 0xa68236, roughness: 0.38, metalness: 0.85 }),
          cableMat: new T.MeshStandardMaterial({ color: 0x232625, roughness: 0.62, metalness: 0.74 }),
        });

        const addBox = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
          const m = mk(new T.BoxGeometry(w, h, d), mat, x, y, z);
          m.rotation.set(rx, ry, rz);
          parent.add(m);
          return m;
        };

        const addCyl = (parent, rt, rb, h, mat, x, y, z, rx = 0, rz = 0, seg = 16) => {
          const m = mk(new T.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
          m.rotation.set(rx, 0, rz);
          parent.add(m);
          return m;
        };

        const addWeldBead = (parent, mat, p1, p2, radius = 0.014) => {
          const v1 = new T.Vector3(p1[0], p1[1], p1[2]);
          const v2 = new T.Vector3(p2[0], p2[1], p2[2]);
          const dir = v2.clone().sub(v1);
          const len = dir.length();
          if (len < 0.001) return null;
          const mid = v1.clone().add(v2).multiplyScalar(0.5);
          const m = mk(new T.CylinderGeometry(radius, radius, len, 6), mat, mid.x, mid.y, mid.z);
          m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
          parent.add(m);
          return m;
        };

        const addPeriscope = (parent, bodyMat, glassMat, x, y, z, ry = 0) => {
          const g = new T.Group();
          g.position.set(x, y, z);
          g.rotation.y = ry;
          addBox(g, 0.14, 0.09, 0.11, bodyMat, 0, 0.045, 0);
          addBox(g, 0.16, 0.02, 0.13, bodyMat, 0, 0.095, 0.01);
          addBox(g, 0.10, 0.042, 0.018, glassMat, 0, 0.055, 0.056);
          parent.add(g);
          return g;
        };

        const addGrabHandle = (parent, mat, x, y, z, len = 0.28, rx = 0, ry = 0, rz = 0) => {
          const g = new T.Group();
          g.position.set(x, y, z);
          g.rotation.set(rx, ry, rz);
          addCyl(g, 0.011, 0.011, len, mat, 0, 0.045, 0, 0, PI / 2, 8);
          addCyl(g, 0.011, 0.011, 0.05, mat, -len * 0.45, 0.02, 0, 0, 0, 8);
          addCyl(g, 0.011, 0.011, 0.05, mat, len * 0.45, 0.02, 0, 0, 0, 8);
          parent.add(g);
          return g;
        };

        const addJerryCan = (parent, mat, capMat, x, y, z, ry = 0) => {
          const g = new T.Group();
          g.position.set(x, y, z);
          g.rotation.y = ry;
          addBox(g, 0.16, 0.34, 0.26, mat, 0, 0.17, 0);
          for (const s of [-1, 1]) {
            addBox(g, 0.012, 0.22, 0.025, mat, s * 0.082, 0.17, 0, 0.68, 0, 0);
            addBox(g, 0.012, 0.22, 0.025, mat, s * 0.082, 0.17, 0, -0.68, 0, 0);
          }
          addCyl(g, 0.022, 0.024, 0.05, capMat, 0.02, 0.36, 0.07, 0.35, 0, 8);
          addBox(g, 0.08, 0.02, 0.16, capMat, 0, 0.36, -0.02);
          parent.add(g);
          return g;
        };

        const addExhaustPipe = (parent, shieldMat, pipeMat, sootMat, x, y, z, len = 0.32, ry = 0) => {
          const g = new T.Group();
          g.position.set(x, y, z);
          g.rotation.y = ry;
          addCyl(g, 0.045, 0.045, len, pipeMat, 0, 0, 0, PI / 2, 0, 10);
          addCyl(g, 0.048, 0.048, 0.06, sootMat, 0, 0, -len * 0.48, PI / 2, 0, 10);
          addCyl(g, 0.065, 0.065, len * 0.72, shieldMat, 0, 0.01, 0.02, PI / 2, 0, 10);
          parent.add(g);
          return g;
        };

        const addDetailedWheel = (parent, r, width, rubberMat, rimMat, boltMat, x, y, z, side) => {
          const w = mk(new T.CylinderGeometry(r, r, width, 18).rotateZ(PI / 2), rubberMat, x, y, z);
          w.userData.r = r;
          const rim = mk(new T.CylinderGeometry(r * 0.68, r * 0.68, width + 0.025, 14).rotateZ(PI / 2), rimMat);
          const hub = mk(new T.CylinderGeometry(r * 0.24, r * 0.24, width + 0.065, 10).rotateZ(PI / 2), boltMat);
          w.add(rim, hub);
          for (let b = 0; b < 6; b++) {
            const ang = (b / 6) * PI * 2;
            const bolt = mk(
              new T.CylinderGeometry(0.018, 0.018, 0.03, 6).rotateZ(PI / 2),
              boltMat,
              side * (width * 0.52),
              Math.cos(ang) * r * 0.44,
              Math.sin(ang) * r * 0.44
            );
            w.add(bolt);
          }
          parent.add(w);
          return w;
        };

        const addTowCable = (parent, mat, pts) => {
          const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
          const m = mk(new T.TubeGeometry(curve, 18, 0.024, 6, false), mat, 0, 0, 0);
          parent.add(m);
          return m;
        };

        const addSpareLinks = (parent, count, w, mat, pinMat, x, y, z, rx = 0, ry = 0, rz = 0) => {
          const g = new T.Group();
          g.position.set(x, y, z);
          g.rotation.set(rx, ry, rz);
          for (let i = 0; i < count; i++) {
            const ox = (i - (count - 1) / 2) * 0.19;
            addBox(g, 0.15, 0.048, w, mat, ox, 0, 0);
            addBox(g, 0.04, 0.075, w * 0.22, pinMat, ox, 0.048, 0);
            for (const s of [-1, 1]) {
              addBox(g, 0.06, 0.056, 0.042, pinMat, ox, 0, s * (w * 0.52));
            }
          }
          parent.add(g);
          return g;
        };

        const wallSeg = (parent, mat, A, B, o = {}) => {
          const { y = 0.37, h = 0.74, th = 0.10, lean = 0.12, ext = 0.5, off = 0, cx = 0, cz = 0 } = o;
          const dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz);
          const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
          const yaw = Math.atan2(dx, dz);
          const nx = dz / len, nz = -dx / len;
          const sgn = ((mx - cx) * nx + (mz - cz) * nz) >= 0 ? 1 : -1;
          return addBox(parent, th, h, len + th * ext * 2, mat, mx + sgn * nx * off, y, mz + sgn * nz * off, 0, yaw, -sgn * lean);
        };

        function addHeadlight(parent, x, y, z, lensMat, guardMat, darkMat) {
          addCyl(parent, 0.105, 0.105, 0.12, darkMat, x, y, z, PI / 2, 0, 12);
          addCyl(parent, 0.088, 0.088, 0.03, lensMat, x, y, z + 0.055, PI / 2, 0, 12);
          addBox(parent, 0.25, 0.02, 0.02, guardMat, x, y + 0.13, z + 0.07);
          for (const s of [-1, 1]) {
            addBox(parent, 0.02, 0.24, 0.02, guardMat, x + s * 0.12, y + 0.01, z + 0.07);
            addBox(parent, 0.02, 0.02, 0.15, guardMat, x + s * 0.12, y + 0.13, z);
          }
        }

        function addPioneerTool(parent, x, y, z, woodMat, steelMat, darkMat, rotY = 0) {
          const g = new T.Group();
          g.position.set(x, y, z);
          g.rotation.y = rotY;
          addCyl(g, 0.018, 0.018, 0.92, woodMat, 0, 0, 0, PI / 2, 0, 8);
          addBox(g, 0.025, 0.14, 0.22, steelMat, 0, 0, 0.50);
          for (const cz of [-0.22, 0.26]) addBox(g, 0.05, 0.05, 0.04, darkMat, 0, 0, cz);
          parent.add(g);
        }

        function addAnchoredAntenna(parent, antennasArr, x, y, z, steelMat, darkMat, length = 2.15) {
          const mount = new T.Group();
          mount.position.set(x, y, z);
          addCyl(mount, 0.105, 0.12, 0.032, darkMat, 0, 0.016, 0, 0, 0, 12);
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * PI * 2 + PI / 4;
            addCyl(mount, 0.014, 0.014, 0.024, steelMat, Math.cos(a) * 0.085, 0.034, Math.sin(a) * 0.085, 0, 0, 6);
          }
          addCyl(mount, 0.055, 0.085, 0.12, steelMat, 0, 0.09, 0, 0, 0, 12);
          for (let i = 0; i < 4; i++) {
            addCyl(mount, 0.038, 0.038, 0.014, darkMat, 0, 0.165 + i * 0.02, 0, 0, 0, 10);
          }
          const pivot = new T.Group();
          pivot.position.set(0, 0.235, 0);
          addCyl(pivot, 0.008, 0.016, length, new T.MeshStandardMaterial({ color: 0x161918, roughness: 0.80, metalness: 0.38 }), 0, length * 0.5, 0, 0, 0, 6);
          addCyl(pivot, 0.012, 0.008, 0.03, new T.MeshStandardMaterial({ color: 0x8a7038, roughness: 0.5, metalness: 0.6 }), 0, length, 0, 0, 0, 6);
          mount.add(pivot);
          parent.add(mount);

          antennasArr.push({
            pivot,
            rx: 0, rz: 0,
            vx: 0, vz: 0,
            prevYaw: parent.rotation.y || 0,
          });
        }

        const _pose = { y: 0, z: 0, rx: 0 }, _ZM = new T.Matrix4().makeScale(0, 0, 0);
        function evalStadiumLoop(u, loop, out) {
          const { zfC, zrC, yc, r, straightLen, arcLen, perimeter } = loop;
          const o = out || {};
          if (loop.ext) return loop.ext(u, loop);
          if (loop.pts) {
            let d = (((u % 1) + 1) % 1) * perimeter, i = 0, a, b, l;
            for (;;) { a = loop.pts[i]; b = loop.pts[(i + 1) % loop.pts.length]; l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || i === loop.pts.length - 1) break; d -= l; i++; }
            const t = l ? d / l : 0, dz = (b[0] - a[0]) / (l || 1), dy = (b[1] - a[1]) / (l || 1);
            o.z = a[0] + (b[0] - a[0]) * t - dy * 0.014; o.y = a[1] + (b[1] - a[1]) * t + dz * 0.014; o.rx = Math.atan2(-dy, dz); return o;
          }
          let d = (((u % 1) + 1) % 1) * perimeter;
          const rOuter = r + 0.014;
          if (d < straightLen) { o.y = yc + rOuter; o.z = zrC + d; o.rx = 0; return o; }
          d -= straightLen;
          if (d < arcLen) {
            const a = PI * 0.5 - (d / arcLen) * PI;
            o.y = yc + Math.sin(a) * rOuter; o.z = zfC + Math.cos(a) * rOuter; o.rx = PI * 0.5 - a; return o;
          }
          d -= arcLen;
          if (d < straightLen) { o.y = yc - rOuter; o.z = zfC - d; o.rx = PI; return o; }
          d -= straightLen;
          const a = -PI * 0.5 - (d / arcLen) * PI;
          o.y = yc + Math.sin(a) * rOuter; o.z = zrC + Math.cos(a) * rOuter; o.rx = PI * 0.5 - a; return o;
        }
        // cleats are drawn as one instanced mesh per track; cl.m stays a plain transform proxy that the track code drives
        function syncCleats(q) {
          const im = q.cim, a = q.cleats;
          for (let i = 0; i < a.length; i++) {
            const m = a[i].m;
            if (m.visible) { m.updateMatrix(); im.setMatrixAt(i, m.matrix); } else im.setMatrixAt(i, _ZM);
          }
          im.instanceMatrix.needsUpdate = true;
        }

        function addRoundedTrack(parent, zFront, zRear, yBottom, yTop, xCenter, width, txArr, side, wheelMat, rubberMat, tileRepeat = 20, shape = null) {
          const r = (yTop - yBottom) * 0.5;
          const yc = (yTop + yBottom) * 0.5;
          const zfC = zFront - r;
          const zrC = zRear + r;
          const thick = 0.09;
          const segs = 12;

          const makeStadiumShape = (radius) => {
            const sh = new T.Shape();
            sh.moveTo(zrC, yc - radius);
            sh.lineTo(zfC, yc - radius);
            for (let i = 1; i <= segs; i++) {
              const a = -PI * 0.5 + (i / segs) * PI;
              sh.lineTo(zfC + Math.cos(a) * radius, yc + Math.sin(a) * radius);
            }
            sh.lineTo(zrC, yc + radius);
            for (let i = 1; i <= segs; i++) {
              const a = PI * 0.5 + (i / segs) * PI;
              sh.lineTo(zrC + Math.cos(a) * radius, yc + Math.sin(a) * radius);
            }
            return sh;
          };

          const tt = makeTrackTexture(tileRepeat);
          const trackBandMat = new T.MeshStandardMaterial({
            map: tt, color: 0x2f312c, roughness: 0.90, metalness: 0.22,
          });

          // ExtrudeGeometry only fixes the hole winding when the outline is counter-clockwise, so force that
          const ccw = (d) => { const v = shape(d).map((p) => new T.Vector2(...p)); return T.ShapeUtils.isClockWise(v) ? v.reverse() : v; };
          const outerShape = shape ? new T.Shape(ccw(0)) : makeStadiumShape(r);
          const innerPath = new T.Path();
          const rIn = r - thick;
          innerPath.moveTo(zrC, yc - rIn);
          innerPath.lineTo(zfC, yc - rIn);
          for (let i = 1; i <= segs; i++) {
            const a = -PI * 0.5 + (i / segs) * PI;
            innerPath.lineTo(zfC + Math.cos(a) * rIn, yc + Math.sin(a) * rIn);
          }
          innerPath.lineTo(zrC, yc + rIn);
          for (let i = 1; i <= segs; i++) {
            const a = PI * 0.5 + (i / segs) * PI;
            innerPath.lineTo(zrC + Math.cos(a) * rIn, yc + Math.sin(a) * rIn);
          }
          outerShape.holes.push(shape ? new T.Path(ccw(thick)) : innerPath);

          const ringGeo = new T.ExtrudeGeometry(outerShape, {
            depth: width, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2,
          });
          ringGeo.rotateY(-PI / 2);
          ringGeo.translate(width * 0.5, 0, 0);
          const intactBand = mk(ringGeo, trackBandMat, side * xCenter, 0, 0);
          parent.add(intactBand);

          const straightLen = zfC - zrC;
          const arcLen = PI * r;
          const pts = shape && shape(0);
          const perimeter = pts ? pts.reduce((n, a, i) => { const b = pts[(i + 1) % pts.length]; return n + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0) : 2 * straightLen + 2 * arcLen;
          const loop = { zfC, zrC, yc, r, straightLen, arcLen, perimeter, pts };

          const brokenBand = new T.Group();
          brokenBand.visible = false;
          const segGeo = new T.BoxGeometry(width * 0.99, thick * 0.92, 0.19);
          const segCount = 46;
          const gapStart = 0.25;
          const gapEnd = 0.42;
          for (let i = 0; i < segCount; i++) {
            const u = i / segCount;
            if (u > gapStart && u < gapEnd) {
              if (u <= gapStart + 0.045) {
                const t = (u - gapStart) / 0.045;
                const p0 = evalStadiumLoop(gapStart, loop);
                const m = mk(segGeo, trackBandMat, side * xCenter, p0.y - t * 0.22, p0.z + t * 0.14);
                m.rotation.x = p0.rx + 0.65 * (0.4 + t);
                brokenBand.add(m);
              } else if (u >= gapEnd - 0.045) {
                const t = (gapEnd - u) / 0.045;
                const p1 = evalStadiumLoop(gapEnd, loop);
                const m = mk(segGeo, trackBandMat, side * xCenter, p1.y - t * 0.24, p1.z - t * 0.14);
                m.rotation.x = p1.rx - 0.72 * (0.4 + t);
                brokenBand.add(m);
              }
              continue;
            }
            const pose = evalStadiumLoop(u, loop);
            const m = mk(segGeo, trackBandMat, side * xCenter, pose.y - 0.025, pose.z);
            m.rotation.x = pose.rx;
            brokenBand.add(m);
          }
          parent.add(brokenBand);

          const cleatGeo = new T.BoxGeometry(width * 0.97, 0.028, 0.075);
          const cleatCount = 42;
          const cleats = [];
          const cim = mk(cleatGeo, wheelMat, 0, 0, 0);
          cleatGeo.computeBoundingSphere();
          const cleatR = cleatGeo.boundingSphere.radius;
          const cim2 = new T.InstancedMesh(cleatGeo, cim.material, cleatCount);
          cim2.castShadow = true; cim2.receiveShadow = true;
          cim2.userData.kr = cleatR;
          cim2.position.set(side * xCenter, 0, 0);
          cleatGeo.boundingSphere = new T.Sphere(new T.Vector3(0, yc, (zfC + zrC) * 0.5), Math.hypot((zfC - zrC) * 0.5 + r + 0.2, r + 0.2, 0.3));
          for (let i = 0; i < cleatCount; i++) {
            const u = i / cleatCount;
            const pose = evalStadiumLoop(u, loop);
            const m = new T.Object3D();
            m.position.set(0, pose.y, pose.z);
            m.rotation.x = pose.rx;
            cleats.push({ m, u });
          }
          parent.add(cim2);

          const q = { t: tt, s: side, loop, cleats, cim: cim2, intactBand, brokenBand, broken: false, xCenter };
          syncCleats(q);
          txArr.push(q);
          return q;
        }

        function makeSprocket(r, w, mat, hubMat, teethCount = 12) {
          const g = new T.Group();
          g.userData.r = r;
          g.add(
            mk(new T.CylinderGeometry(r * 0.88, r * 0.88, w, 16).rotateZ(PI / 2), mat),
            mk(new T.CylinderGeometry(r * 0.42, r * 0.42, w + 0.08, 12).rotateZ(PI / 2), hubMat)
          );
          for (let i = 0; i < teethCount; i++) {
            const ang = (i / teethCount) * PI * 2;
            for (const s of [-1, 1]) {
              const tooth = mk(
                new T.BoxGeometry(0.036, 0.085, 0.065),
                mat,
                s * (w * 0.42),
                Math.cos(ang) * r * 0.95,
                Math.sin(ang) * r * 0.95
              );
              tooth.rotation.x = ang;
              g.add(tooth);
            }
          }
          return g;
        }

        function makeCrewFigure(parent, x, y, z, opts = {}) {
          const { seated = true, yaw = 0, scale = 0.78 } = opts;
          const mat = new T.MeshBasicMaterial({
            color: 0x44ff55, depthTest: false, transparent: true, opacity: 0.9,
          });
          const head = new T.Mesh(new T.SphereGeometry(0.145, 12, 10), mat);
          head.position.set(x, y, z);
          head.rotation.y = yaw;
          head.scale.setScalar(scale);
          head.userData.mk = 1;
          head.userData.crew = 1;
          head.visible = false;
          head.renderOrder = 10;

          const addPart = (geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
            const m = new T.Mesh(geo, mat);
            m.position.set(px, py, pz);
            m.rotation.set(rx, ry, rz);
            m.userData.mk = 1;
            m.userData.crew = 1;
            m.visible = false;
            m.renderOrder = 10;
            head.add(m);
            return m;
          };

          addPart(new T.SphereGeometry(0.165, 12, 8, 0, PI * 2, 0, PI * 0.56), 0, 0.03, 0);
          addPart(new T.BoxGeometry(0.42, 0.56, 0.24), 0, -0.42, 0);
          addPart(new T.BoxGeometry(0.48, 0.11, 0.26), 0, -0.18, 0);
          for (const s of [-1, 1]) {
            addPart(new T.BoxGeometry(0.11, 0.44, 0.11), s * 0.28, -0.38, 0.08, -0.48, 0, s * 0.14);
            if (seated) {
              addPart(new T.BoxGeometry(0.15, 0.14, 0.42), s * 0.13, -0.72, 0.18);
              addPart(new T.BoxGeometry(0.13, 0.38, 0.13), s * 0.13, -0.92, 0.34, -0.22);
            } else {
              addPart(new T.BoxGeometry(0.15, 0.62, 0.16), s * 0.13, -0.98, 0);
            }
          }
          parent.add(head);
          return head;
        }

        function addModulesXray(hull, engPos, rackPos) {
          const eng = new T.Mesh(
            new T.BoxGeometry(1.36, 0.58, 1.28),
            new T.MeshBasicMaterial({ color: 0xffaa33, depthTest: false, transparent: true, opacity: 0.85 })
          );
          eng.position.set(engPos[0], engPos[1], engPos[2]);
          eng.userData.mk = 1;
          eng.visible = false;
          eng.renderOrder = 10;
          hull.add(eng);

          const rack = new T.Mesh(
            new T.BoxGeometry(1.12, 0.42, 0.96),
            new T.MeshBasicMaterial({ color: 0xff4444, depthTest: false, transparent: true, opacity: 0.85 })
          );
          rack.position.set(rackPos[0], rackPos[1], rackPos[2]);
          rack.userData.mk = 1;
          rack.visible = false;
          rack.renderOrder = 10;
          hull.add(rack);
          return { eng, rack };
        }

        function addAmmoRackBox(parent, pos, opts = {}) {
          const {
            rows = 2, cols = 4, shellR = 0.044, shellLen = 0.42,
            horiz = false, rotY = 0, name = 'Ammo Rack',
          } = opts;
          const group = new T.Group();
          group.position.set(pos[0], pos[1], pos[2]);
          group.rotation.y = rotY;
          group.userData.mk = 1;
          group.userData.ammo = 1;
          group.userData.name = name;
          group.visible = false;

          const frameMat = new T.MeshBasicMaterial({
            color: 0xcc261e, depthTest: false, transparent: true, opacity: 0.42,
          });
          const shellMat = new T.MeshBasicMaterial({
            color: 0xff3b2f, depthTest: false, transparent: true, opacity: 0.92,
          });
          const tipMat = new T.MeshBasicMaterial({
            color: 0xffaa33, depthTest: false, transparent: true, opacity: 0.95,
          });

          const stepX = shellR * 2.5;
          const stepY = horiz ? shellR * 2.4 : shellLen * 1.1;
          const w = cols * stepX + 0.06;
          const h = horiz ? rows * stepY + 0.06 : shellLen + 0.08;
          const d = horiz ? shellLen + 0.08 : rows * stepX + 0.06;

          const frame = new T.Mesh(new T.BoxGeometry(w, h, d), frameMat);
          frame.userData.mk = 1;
          frame.userData.ammo = 1;
          frame.renderOrder = 10;
          frame.visible = false;
          group.add(frame);

          const shellGeo = new T.CylinderGeometry(shellR * 0.92, shellR, shellLen, 7);
          const tipGeo = new T.ConeGeometry(shellR * 0.9, shellR * 1.9, 7);
          if (horiz) {
            shellGeo.rotateX(PI / 2);
            tipGeo.rotateX(PI / 2);
          }

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const ox = (c - (cols - 1) * 0.5) * stepX;
              const oy = horiz ? (r - (rows - 1) * 0.5) * stepY : 0;
              const oz = horiz ? 0 : (r - (rows - 1) * 0.5) * stepX;
              const sm = new T.Mesh(shellGeo, shellMat);
              sm.position.set(ox, oy, oz);
              sm.userData.mk = 1;
              sm.userData.ammo = 1;
              sm.renderOrder = 11;
              sm.visible = false;
              const tp = new T.Mesh(tipGeo, tipMat);
              if (horiz) tp.position.set(0, 0, shellLen * 0.5 + shellR * 0.9);
              else tp.position.set(0, shellLen * 0.5 + shellR * 0.9, 0);
              tp.userData.mk = 1;
              tp.userData.ammo = 1;
              tp.renderOrder = 11;
              tp.visible = false;
              sm.add(tp);
              group.add(sm);
            }
          }

          parent.add(group);
          group.userData.frameMat = frameMat;
          group.userData.shellMat = shellMat;
          group.userData.tipMat = tipMat;
          group.userData.hitRadius = Math.max(w, h, d) * 0.58;
          group.userData.detonated = false;
          return group;
        }

        function makeBrokenBarrel(barrelGroup, r, zPos, liveryMat, sootMat) {
          const g = new T.Group();
          g.position.set(0, 0, zPos);
          g.visible = false;
          const innerCore = new T.Mesh(
            new T.CylinderGeometry(r * 0.72, r * 0.72, 0.14, 10).rotateX(PI / 2),
            sootMat
          );
          g.add(innerCore);
          const petalCount = 6;
          for (let i = 0; i < petalCount; i++) {
            const ang = (i / petalCount) * PI * 2;
            const pivot = new T.Group();
            pivot.rotation.z = ang;
            const petal = mk(new T.BoxGeometry(r * 0.62, 0.024, 0.42), i % 2 === 0 ? liveryMat : sootMat, 0, r * 0.85, 0.21);
            pivot.rotation.x = -(0.55 + (i % 3) * 0.16);
            pivot.add(petal);
            g.add(pivot);
          }
          barrelGroup.add(g);
          return g;
        }

        function finalizeRig(rig) {
          rig.gunRestZ = rig.gun.position.z;
          rig.gun.userData.restZ = rig.gun.position.z;
          if (rig.barrel) {
            rig.gun.userData.barrel = rig.barrel;
            rig.barrel.userData.restZ = 0;
          }
          rig.tuRestPos = rig.tu.position.clone();
          rig.tuRestRot = rig.tu.rotation.clone();
          rig.blown = false;
          rig.tuPhys = null;
          rig.engineWounded = false;
          rig.engineFire = false;
          rig.barrelDamaged = false;
          rig.breechDamaged = false;
          rig.ringJammed = false;
          rig.trackBroken = { '-1': false, '1': false };

          rig.hitDecalsHull = new T.Group();
          rig.hitDecalsHull.name = 'hitDecalsHull';
          rig.hull.add(rig.hitDecalsHull);

          rig.hitDecalsTurret = new T.Group();
          rig.hitDecalsTurret.name = 'hitDecalsTurret';
          rig.tu.add(rig.hitDecalsTurret);

          rig.hitDecals = rig.hitDecalsHull;

          const scorchRing = new T.Mesh(
            new T.RingGeometry(0.68, 0.94, 24),
            new T.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.98, metalness: 0.05, side: T.DoubleSide })
          );
          scorchRing.rotation.x = -PI / 2;
          scorchRing.position.set(rig.tu.position.x, rig.tu.position.y + 0.02, rig.tu.position.z);
          scorchRing.visible = false;
          rig.hull.add(scorchRing);
          rig.scorchRing = scorchRing;

          if (rig.breechMesh && rig.breechMesh.material) {
            rig.breechBaseColor = rig.breechMesh.material.color.getHex();
          }

          return rig;
        }

        const MARK = {};
        // real 3D damage: a ring profile [radius, height, colour] spun into a torn metal crater
        const PROFILE = {
          pen: [[0, .006, 0x000000], [.048, .006, 0x020202], [.062, .055, 0x3a2e24], [.078, .062, 0xc3c8ce], [.104, .018, 0x5a5d60], [.15, .002, 0x181512]],
          nopen: [[0, .004, 0x1c1a18], [.035, .008, 0x34363a], [.058, .032, 0xb4bac0], [.082, .022, 0x6a6e72], [.115, .001, 0x22201d]],
          ricochet: [[0, .004, 0x101010], [.026, .006, 0x2c2c2c], [.052, .034, 0xd5dadf], [.075, .012, 0x777c81], [.105, .001, 0x1d1b19]]
        };
        function markGeo(type) {
          if (MARK[type]) return MARK[type];
          const N = 18, P = [], C = [], rows = PROFILE[type], col = new T.Color();
          const pt = (i, k) => { const [r, h, c] = rows[i], a = (k % N) / N * 6.283, w = Math.sin((k % N) * 12.9898 + i * 4.1) * 43758.5453, j = w - Math.floor(w), d = r * (.8 + j * .4); col.set(c); return [[Math.cos(a) * d, Math.sin(a) * d, h * (.55 + j * .9)], [col.r, col.g, col.b]]; };
          for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < N; k++)
            for (const [x, y] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]) { const [v, c] = pt(x, y); P.push(...v); C.push(...c); }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
          geo.setAttribute('color', new T.Float32BufferAttribute(C, 3));
          geo.computeVertexNormals();
          return (MARK[type] = geo);
        }
        const markMat = () => MARK.mat || (MARK.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .45, flatShading: true, side: T.DoubleSide }));

        function addHitMark(rig, localPos, localNormal, type, attachToTurret = false, localRicDir = null) {
          if (!rig) return null;
          const targetGroup = attachToTurret ? rig.hitDecalsTurret : rig.hitDecalsHull;
          if (!targetGroup) return null;

          const g = new T.Group();
          const n = localNormal.clone().normalize();
          g.position.copy(localPos).addScaledVector(n, 0.008);
          g.quaternion.copy(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), n));

          if (type === 'ricochet') {
            let ang = 0;
            if (localRicDir && localRicDir.lengthSq() > 1e-6) {
              const proj = localRicDir.clone().addScaledVector(n, -localRicDir.dot(n));
              if (proj.lengthSq() > 1e-6) {
                proj.normalize();
                const invQ = g.quaternion.clone().invert();
                const localTangent = proj.applyQuaternion(invQ);
                ang = Math.atan2(-localTangent.x, localTangent.y);
              }
            }
            g.rotateZ(ang);
          } else g.rotateZ(Math.random() * 6.283);
          const mark = new T.Mesh(markGeo(type), markMat());
          if (type === 'ricochet') { mark.scale.set(0.7, 2.8, 1); mark.position.y = 0.18; }
          else mark.scale.setScalar(1.15 + Math.random() * 0.25);
          g.add(mark);
          targetGroup.add(g);
          return g;
        }

        function clearHitMarks(rig) {
          if (!rig) return;
          for (const grp of [rig.hitDecalsHull, rig.hitDecalsTurret]) {
            if (!grp) continue;
            while (grp.children.length) grp.remove(grp.children[0]);
          }
        }

        function setTrackBroken(rig, sideOrBroken, maybeBroken) {
          if (!rig) return;
          const side = typeof maybeBroken === 'boolean' ? sideOrBroken : -1;
          const broken = typeof maybeBroken === 'boolean' ? maybeBroken : !!sideOrBroken;
          rig.trackBroken[String(side)] = broken;
          rig.tx.forEach((q) => {
            if (q.s !== side) return;
            q.broken = broken;
            if (q.intactBand) q.intactBand.visible = !broken;
            if (q.brokenBand) q.brokenBand.visible = broken;
            for (let i = 0; i < q.cleats.length; i++) {
              const cl = q.cleats[i];
              if (broken && cl.u > 0.25 && cl.u < 0.42) {
                if (cl.u <= 0.295) {
                  const t = (cl.u - 0.25) / 0.045;
                  const p0 = evalStadiumLoop(0.25, q.loop);
                  cl.m.position.y = p0.y - t * 0.22;
                  cl.m.position.z = p0.z + t * 0.14;
                  cl.m.rotation.x = p0.rx + 0.65 * (0.4 + t);
                  cl.m.visible = true;
                } else if (cl.u >= 0.375) {
                  const t = (0.42 - cl.u) / 0.045;
                  const p1 = evalStadiumLoop(0.42, q.loop);
                  cl.m.position.y = p1.y - t * 0.24;
                  cl.m.position.z = p1.z - t * 0.14;
                  cl.m.rotation.x = p1.rx - 0.72 * (0.4 + t);
                  cl.m.visible = true;
                } else {
                  cl.m.visible = false;
                }
              } else {
                const pose = evalStadiumLoop(cl.u, q.loop);
                cl.m.position.y = pose.y;
                cl.m.position.z = pose.z;
                cl.m.rotation.x = pose.rx;
                cl.m.visible = true;
              }
            }
            syncCleats(q);
          });
        }

        function setTurretBlown(rig, blown) {
          if (!rig) return;
          rig.blown = !!blown;
          if (rig.scorchRing) rig.scorchRing.visible = !!blown;
          if (blown) {
            const randSigned = (min, max) => (Math.random() < 0.5 ? -1 : 1) * (min + Math.random() * (max - min));
            rig.tuPhys = {
              vx: randSigned(1.2, 3.8),
              vy: 6.5 + Math.random() * 5.0,
              vz: randSigned(1.2, 3.8),
              wx: (Math.random() * 2 - 1) * 4.5,
              wy: (Math.random() * 2 - 1) * 4.5,
              wz: (Math.random() * 2 - 1) * 4.5,
              groundY: 0.42,
              settled: false,
              bounces: 0,
            };
          } else {
            rig.tuPhys = null;
            rig.tu.position.copy(rig.tuRestPos);
            rig.tu.rotation.copy(rig.tuRestRot);
          }
        }

        function setEngineWounded(rig, wounded) {
          if (!rig) return;
          rig.engineWounded = !!wounded;
          rig.engineFire = !!wounded;
        }

        function setBarrelDamaged(rig, damaged) {
          if (!rig) return;
          rig.barrelDamaged = !!damaged;
          if (rig.brokenBarrel) rig.brokenBarrel.visible = !!damaged;
        }

        function setBreechDamaged(rig, damaged) {
          if (!rig) return;
          rig.breechDamaged = !!damaged;
          if (rig.breechMesh && rig.breechMesh.material) {
            if (damaged) {
              rig.breechMesh.material.color.setHex(0xff3322);
              rig.breechMesh.material.emissive = new T.Color(0x661100);
              rig.breechMesh.material.emissiveIntensity = 0.7;
            } else {
              rig.breechMesh.material.color.setHex(rig.breechBaseColor || 0x3b3f3c);
              rig.breechMesh.material.emissive = new T.Color(0x000000);
              rig.breechMesh.material.emissiveIntensity = 0;
            }
          }
        }

        function setRingJammed(rig, jammed) {
          if (!rig) return;
          rig.ringJammed = !!jammed;
        }

        function updateTracksDiff(rig, forwardSpeed, turnRate, dt) {
          if (!rig || !dt) return;
          const leftSpd = forwardSpeed - turnRate * 3.8;
          const rightSpd = forwardSpeed + turnRate * 3.8;
          let qL = null, qR = null;
          for (let i = 0; i < rig.tx.length; i++) { const t = rig.tx[i]; if (!qL && t.s < 0) qL = t; if (!qR && t.s > 0) qR = t; }
          for (let i = 0; i < rig.wh.length; i++) {
            const w = rig.wh[i];
            const r = (w.userData && w.userData.r > 0) ? w.userData.r : 0.3;
            const isLeft = w.position.x < 0;
            const qTrack = isLeft ? qL : qR;
            if (qTrack && qTrack.broken) continue;
            w.rotation.x += ((isLeft ? leftSpd : rightSpd) * dt) / r;
          }
          rig.tx.forEach((q) => {
            if (q.broken) return;
            const spd = q.s < 0 ? leftSpd : rightSpd;
            const deltaU = (spd * dt) / Math.max(0.1, q.loop.perimeter);
            q.t.offset.x -= (spd * dt) / 0.27;
            for (let i = 0; i < q.cleats.length; i++) {
              const cl = q.cleats[i];
              cl.u = (((cl.u + deltaU) % 1) + 1) % 1;
              const pose = evalStadiumLoop(cl.u, q.loop, _pose);
              cl.m.position.y = pose.y;
              cl.m.position.z = pose.z;
              cl.m.rotation.x = pose.rx;
            }
            syncCleats(q);
          });
        }

        function updateTracks(rig, speed, dt) {
          updateTracksDiff(rig, speed, 0, dt);
        }

        // 0. M18 Hellcat (US, 1944)
        function buildM18() {
          const root = new T.Group(), hull = new T.Group(), wh = [], tx = [], antennas = [], armorMeshes = [];
          root.add(hull);
          const { canvas, leather, wood, steel, wornSteel, dark, soot, muzzleTipMat, rubber, gunMat, breechMat, opticMat, lensMat, brassMat, cableMat } = makeSharedMats();
          const olive = makeArmorMat(0x4a4c36, { roughness: 0.86, metalness: 0.14, weathering: 0.18, camo: false });
          const oliveDk = makeArmorMat(0x383a29, { roughness: 0.88, metalness: 0.14, weathering: 0.14, camo: false });
          const interior = new T.MeshStandardMaterial({ color: 0x1b1f16, roughness: 0.94, metalness: 0.06 });

          const solid = (tris, mat, parent) => {
            const p = [], uv = [];
            for (const t of tris) for (const v of t) { p.push(...v); uv.push((v[0] + v[2]) * 0.4, v[1] * 0.4 + v[2] * 0.1); }
            const g = new T.BufferGeometry();
            g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
            g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
            g.computeVertexNormals();
            const m = mk(g, mat); m.material.side = T.DoubleSide; parent.add(m); return m;
          };
          const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
          const hp = ext([[-2.50, 0.42], [2.24, 0.40], [2.84, 0.80], [2.45, 1.03], [-2.56, 1.03]], 2.10, 0.02);
          hp.rotateY(-PI / 2); hp.translate(1.05, 0, 0);
          const hullBody = mk(hp, olive, 0, 0, 0);
          hullBody.userData.isTurret = false; hull.add(hullBody); armorMeshes.push(hullBody);

          // [z, bottom half-width, bottom y, top half-width, top y]
          const sec = [[-2.60, 1.42, 1.02, 1.24, 1.28], [-2.28, 1.53, 1.02, 1.24, 1.32], [1.55, 1.53, 1.02, 1.22, 1.32], [2.45, 1.50, 1.01, 1.34, 1.08], [2.88, 1.02, 0.80, 0.98, 0.87]];
          const ring = ([z, bw, by, tw, ty]) => [[-bw, by, z], [-tw, ty, z], [tw, ty, z], [bw, by, z]];
          const tris = [];
          for (let i = 0; i < sec.length - 1; i++) {
            const p = ring(sec[i]), q = ring(sec[i + 1]);
            for (let k = 0; k < 4; k++) tris.push(...quad(p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]));
          }
          tris.push(...quad(...ring(sec[0])), ...quad(...ring(sec[sec.length - 1])));
          const upper = solid(tris, olive, hull);
          upper.userData.isTurret = false; armorMeshes.push(upper);

          for (const s of [-1, 1]) {
            addWeldBead(hull, oliveDk, [s * 1.22, 1.32, 1.55], [s * 1.22, 1.32, -2.28], 0.014);
            addWeldBead(hull, oliveDk, [s * 1.22, 1.32, 1.55], [s * 1.34, 1.08, 2.45], 0.014);
          }
          addWeldBead(hull, oliveDk, [-1.22, 1.32, 1.55], [1.22, 1.32, 1.55], 0.015);
          addWeldBead(hull, oliveDk, [-1.34, 1.08, 2.45], [1.34, 1.08, 2.45], 0.016);
          // bolted transmission access plate
          const tmPlate = addBox(hull, 1.50, 0.035, 0.56, oliveDk, 0, 1.195, 2.02, 0.261);
          for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) addCyl(hull, 0.022, 0.022, 0.03, steel, i * 0.22, 1.22 - e * 0.06, 2.02 + e * 0.23, 0.261, 0, 8);
          addSpareLinks(hull, 5, 0.34, steel, wornSteel, 0, 0.60, 2.58, -0.95, 0, 0);

          for (const s of [-1, 1]) {
            addBox(hull, 0.06, 0.09, 0.10, dark, s * 0.82, 1.17, 2.02);
            hull.add(mk(new T.TorusGeometry(0.042, 0.014, 6, 12), steel, s * 0.82, 1.22, 2.04));
            addBox(hull, 0.06, 0.09, 0.10, dark, s * 0.86, 1.22, -2.38);
            hull.add(mk(new T.TorusGeometry(0.042, 0.014, 6, 12), steel, s * 0.86, 1.27, -2.40));
          }

          addCyl(hull, 0.11, 0.11, 1.18, dark, 0, 1.14, -2.62, 0, PI / 2, 12);
          addBox(hull, 1.28, 0.04, 0.28, oliveDk, 0, 1.24, -2.62);
          for (const sx of [-0.46, 0.46]) addExhaustPipe(hull, oliveDk, steel, soot, sx, 1.12, -2.72, 0.26, 0);
          addCyl(hull, 0.13, 0.13, 1.24, canvas, 0, 1.44, -2.28, 0, PI / 2, 14);
          for (const bx of [-0.42, 0.42]) addCyl(hull, 0.138, 0.138, 0.04, leather, bx, 1.44, -2.28, 0, PI / 2, 14);
          addBox(hull, 1.48, 0.03, 0.04, dark, 0, 1.38, -2.68);
          addJerryCan(hull, oliveDk, dark, -0.78, 1.32, -2.26, PI * 0.5);
          addJerryCan(hull, oliveDk, dark, 0.78, 1.32, -2.26, -PI * 0.5);

          addBox(hull, 1.62, 0.04, 1.10, oliveDk, 0, 1.33, -1.62);
          for (let i = 0; i < 6; i++) addBox(hull, 1.48, 0.025, 0.08, dark, 0, 1.355, -2.04 + i * 0.16);

          for (const s of [-1, 1]) {
            addBox(hull, 0.44, 0.055, 0.36, oliveDk, s * 0.62, 1.34, 1.40);
            addPeriscope(hull, oliveDk, opticMat, s * 0.62, 1.36, 1.52, 0);
            addGrabHandle(hull, steel, s * 0.62, 1.37, 1.26, 0.22);
            addHeadlight(hull, s * 0.92, 1.24, 2.20, lensMat, steel, dark);
            addBox(hull, 0.08, 0.14, 0.14, dark, s * 0.76, 0.76, 2.74);
            
            addBox(hull, 0.38, 0.16, 0.22, dark, s * 0.58, 1.12, -2.56);
            addBox(hull, 0.20, 0.18, 0.94, oliveDk, s * 1.45, 1.10, -0.56);
            addPioneerTool(hull, s * 1.45, 1.13, 0.58, wood, steel, dark);
            addTowCable(hull, cableMat, [[s * 1.48, 1.12, 1.65], [s * 1.53, 1.12, 0.5], [s * 1.53, 1.12, -0.8], [s * 1.47, 1.12, -1.9]]);
            for (const cz of [0.36, 0.84]) addBox(hull, 0.09, 0.06, 0.05, dark, s * 1.45, 1.13, cz);
            const trackPath = (d) => {
              const arc = (zc, yc, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const a = (a0 + (a1 - a0) * i / 8) * PI / 180; return [zc + Math.cos(a) * (r - d), yc + Math.sin(a) * (r - d)]; });
              return [...arc(2.34, 0.62, 0.37, 90, -50), [1.68, 0.02 + d], [-1.66, 0.02 + d], ...arc(-2.28, 0.57, 0.38, -120, -270)];
            };
            addRoundedTrack(hull, 2.71, -2.66, 0.02, 0.98, 1.27, 0.37, tx, s, steel, rubber, 20, trackPath);
            for (let i = 0; i < 5; i++) {
              const wz = -1.55 + i * 0.775;
              addBox(hull, 0.08, 0.10, 0.34, oliveDk, s * 1.06, 0.46, wz + 0.14, 0.22);
              wh.push(addDetailedWheel(hull, 0.32, 0.30, rubber, oliveDk, wornSteel, s * 1.27, 0.42, wz, s));
            }
            for (let i = 0; i < 4; i++) {
              const rr = mk(new T.CylinderGeometry(0.085, 0.085, 0.30, 12).rotateZ(PI / 2), oliveDk, s * 1.27, 0.80, -1.163 + i * 0.775);
              rr.userData.r = 0.085; hull.add(rr); wh.push(rr);
            }
            const spk = makeSprocket(0.30, 0.31, oliveDk, dark, 14);
            spk.position.set(s * 1.27, 0.62, 2.34); hull.add(spk); wh.push(spk);
            wh.push(addDetailedWheel(hull, 0.30, 0.30, oliveDk, olive, dark, s * 1.27, 0.57, -2.28, s));
            // fender flaps
            addBox(hull, 0.46, 0.035, 0.44, oliveDk, s * 1.30, 0.97, 2.74, 0.45);
            addBox(hull, 0.46, 0.26, 0.035, dark, s * 1.30, 0.92, -2.70, 0.15);
            addCyl(hull, 0.06, 0.06, 0.06, new T.MeshStandardMaterial({ color: 0x7a2a20 }), s * 1.25, 1.14, -2.62, PI / 2, 0, 12);
          }

          const tu = new T.Group();
          tu.position.set(0, 1.32, 0.08);
          tu.scale.y = 1.15;
          hull.add(tu);
          addCyl(tu, 0.92, 0.94, 0.14, oliveDk, 0, 0.07, -0.20, 0, 0, 28);
          addCyl(tu, 0.86, 0.86, 0.06, interior, 0, 0.15, -0.20, 0, 0, 28);
          
          const apMat = new T.MeshStandardMaterial({ color: 0x20221e, roughness: 0.55, metalness: 0.5 });
          const bandMat = new T.MeshStandardMaterial({ color: 0xc9b23a, roughness: 0.6 });
          function round76(parent, x, y, z, rz = 0) {
            const g = new T.Group(); g.position.set(x, y, z); g.rotation.z = rz; parent.add(g);
            addCyl(g, 0.052, 0.052, 0.018, brassMat, 0, 0.009, 0, 0, 0, 14);
            addCyl(g, 0.044, 0.047, 0.24, brassMat, 0, 0.138, 0, 0, 0, 14);
            addCyl(g, 0.038, 0.044, 0.05, brassMat, 0, 0.283, 0, 0, 0, 14);
            addCyl(g, 0.038, 0.038, 0.09, apMat, 0, 0.353, 0, 0, 0, 14);
            addCyl(g, 0.039, 0.039, 0.016, bandMat, 0, 0.345, 0, 0, 0, 14);
            addCyl(g, 0.006, 0.038, 0.12, apMat, 0, 0.458, 0, 0, 0, 14);
          }
          for (let i = 0; i < 5; i++) round76(tu, -0.68 + i * 0.12, 0.30, -1.38);
          for (const y of [0.36, 0.54]) for (const z of [-1.44, -1.32]) addBox(tu, 0.62, 0.025, 0.02, dark, -0.44, y, z);
          tu.add(mk(new T.TorusGeometry(0.065, 0.012, 6, 12), wornSteel, -0.32, 0.42, 0.32));

          // [x, z, floor y, rim y] for the right half, front to back
          const half = [[0.50, 0.74, 0.12, 0.77], [0.88, 0.54, 0.12, 0.73], [1.08, 0.12, 0.12, 0.70], [1.12, -0.38, 0.12, 0.80], [1.02, -0.92, 0.22, 0.82], [0.90, -1.52, 0.32, 0.83], [0.62, -1.82, 0.36, 0.83]];
          const plan = [...half, ...half.slice().reverse().map(([x, z, f, h]) => [-x, z, f, h])];
          const top = ([x, z, f, h]) => [x * 0.87, h, -0.35 + (z + 0.35) * 0.93];
          const low = ([x, z, f]) => [x, f, z];
          const inn = ([x, y, z]) => [x * 0.91, y, -0.35 + (z + 0.35) * 0.93];
          plan.forEach((P, i) => {
            const Q = plan[(i + 1) % plan.length];
            const wall = solid(quad(low(P), low(Q), top(Q), top(P)), olive, tu);
            wall.userData.isTurret = true; armorMeshes.push(wall);
            solid(quad(inn(low(P)), inn(low(Q)), inn(top(Q)), inn(top(P))), interior, tu);
            solid(quad(top(P), top(Q), inn(top(Q)), inn(top(P))), oliveDk, tu);
          });
          // sloped bustle underside
          const under = plan.filter((p) => p[1] <= -0.35).map(low);
          solid(under.slice(1).map((v, i) => [[0, 0.12, -0.38], under[i], v]), oliveDk, tu);
          // side grab rails, bustle stowage rack and rolled tarp
          for (const s of [-1, 1]) {
            addWeldBead(tu, steel, [s * 1.012, 0.55, 0.10], [s * 1.047, 0.56, -0.40], 0.018);
            addWeldBead(tu, steel, [s * 1.047, 0.56, -0.40], [s * 0.952, 0.58, -0.95], 0.018);
            for (const [x, y, z] of [[1.00, 0.55, 0.08], [1.035, 0.56, -0.40], [0.94, 0.58, -0.93]]) addBox(tu, 0.04, 0.035, 0.035, dark, s * x, y, z);
            }
          for (let i = 0; i < 6; i++) addBox(tu, 0.17, 0.36, 0.07, dark, -0.48 + i * 0.192, 0.60, -1.84);
          // pedestal from the floor, braced to the side wall at rim height
          addCyl(tu, 0.11, 0.12, 0.04, dark, 0.58, 0.22, -0.80, 0, 0, 14);
          addCyl(tu, 0.040, 0.055, 0.74, gunMat, 0.58, 0.58, -0.80, 0, 0, 10);
          addBox(tu, 0.36, 0.055, 0.09, oliveDk, 0.74, 0.80, -0.80);
          addBox(tu, 0.06, 0.14, 0.20, oliveDk, 0.89, 0.78, -0.80);
          const m2 = new T.Group(); m2.position.set(0.58, 1.02, -0.80); tu.add(m2);
          for (const s of [-1, 1]) addBox(m2, 0.018, 0.14, 0.18, dark, s * 0.065, -0.05, 0);
          addBox(m2, 0.10, 0.12, 0.44, gunMat, 0, 0.02, 0);
          addBox(m2, 0.11, 0.025, 0.24, dark, 0, 0.092, 0.05);
          for (const z of [-0.12, 0.06]) addBox(m2, 0.012, 0.05, 0.012, dark, 0, 0.125, z);
          addCyl(m2, 0.038, 0.038, 0.30, dark, 0, 0.02, 0.37, PI / 2, 0, 12);
          for (let i = 0; i < 6; i++) addCyl(m2, 0.043, 0.043, 0.018, gunMat, 0, 0.02, 0.26 + i * 0.045, PI / 2, 0, 12);
          addCyl(m2, 0.020, 0.023, 0.56, gunMat, 0, 0.02, 0.80, PI / 2, 0, 10);
          addCyl(m2, 0.028, 0.028, 0.06, dark, 0, 0.02, 1.10, PI / 2, 0, 10);
          addCyl(m2, 0.008, 0.008, 0.14, steel, 0, 0.12, 0.56, 0, 0, 6);
          addBox(m2, 0.012, 0.012, 0.16, steel, 0, 0.19, 0.56);
          for (const s of [-1, 1]) {
            addBox(m2, 0.014, 0.014, 0.08, dark, s * 0.035, 0.02, -0.25);
            addCyl(m2, 0.016, 0.016, 0.11, wood, s * 0.055, 0.02, -0.29, 0, 0, 8);
          }
          // ammo can and linked belt
          addBox(m2, 0.14, 0.18, 0.28, oliveDk, 0.17, -0.07, 0.02);
          addBox(m2, 0.15, 0.02, 0.29, dark, 0.17, 0.03, 0.02);
          for (let i = 0; i < 7; i++) {
            const x = 0.17 - i * 0.02, y = 0.05 + Math.sin(i / 6 * PI) * 0.045;
            addCyl(m2, 0.012, 0.012, 0.11, brassMat, x, y, 0.04, PI / 2, 0, 8);
            addCyl(m2, 0.001, 0.012, 0.04, apMat, x, y, 0.115, PI / 2, 0, 8);
          }
          const white = new T.MeshStandardMaterial({ color: 0xcbc8b8, roughness: 0.86, metalness: 0.14, side: T.DoubleSide, transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          // markings are projected onto the armor, so they follow its slopes and curves
          root.updateMatrixWorld(true);
          const caster = new T.Raycaster();
          const decal = (parent, shape, place, dir) => {
            const g = new T.ShapeGeometry(shape, 24), pos = g.attributes.position, idx = g.index.array, out = [];
            const N = 6, v = (i) => new T.Vector2(pos.getX(i), pos.getY(i));
            for (let k = 0; k < idx.length; k += 3) {
              const A = v(idx[k]), B = v(idx[k + 1]), C = v(idx[k + 2]);
              const at = (i, j) => A.clone().addScaledVector(B.clone().sub(A), i / N).addScaledVector(C.clone().sub(A), j / N);
              for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
                out.push(at(i, j), at(i + 1, j), at(i, j + 1));
                if (i + j < N - 1) out.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
              }
            }
            const d = new T.Vector3(...dir), pts = [];
            for (let k = 0; k < out.length; k += 3) {
              const tri = out.slice(k, k + 3).map((q) => {
                const from = parent.localToWorld(new T.Vector3(...place(q.x, q.y)));
                caster.set(from, d);
                const hit = caster.intersectObjects([...armorMeshes, tmPlate], false)[0];
                return hit && parent.worldToLocal(hit.point.addScaledVector(d, -0.0015));
              });
              if (tri.every(Boolean)) tri.forEach((h) => pts.push(h.x, h.y, h.z));
            }
            const geo = new T.BufferGeometry();
            geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
            geo.computeVertexNormals();
            const m = mk(geo, white); m.material.side = T.DoubleSide; parent.add(m);
          };
          const starShape = (r) => new T.Shape(Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, q = i % 2 ? r * 0.4 : r; return new T.Vector2(Math.cos(a) * q, Math.sin(a) * q); }));
          const onGlacis = (u, v) => [u, 2.6, 2.00 - v];
          decal(hull, starShape(0.29), onGlacis, [0, -1, 0]);
          const halo = new T.Shape().absarc(0, 0, 0.35, 0, PI * 2);
          halo.holes.push(new T.Path().absarc(0, 0, 0.31, 0, PI * 2, true));
          decal(hull, halo, onGlacis, [0, -1, 0]);
          for (const s of [-1, 1]) decal(tu, starShape(0.16), (u, v) => [s * 2, 0.34 + v, -0.38 - s * u], [-s, 0, 0]);
          addBox(tu, 0.16, 0.20, 0.14, oliveDk, -0.92, 0.66, -1.36);
          addBox(tu, 0.05, 0.05, 0.12, dark, -0.86, 0.66, -1.30);
          addAnchoredAntenna(tu, antennas, -0.95, 0.76, -1.36, steel, dark, 2.15);

          const khakiMat = new T.MeshStandardMaterial({ color: 0x454230, roughness: 0.92, metalness: 0.04 });
          const skinMat = new T.MeshStandardMaterial({ color: 0xb89172, roughness: 0.86, metalness: 0.02 });
          const helmMat = new T.MeshStandardMaterial({ color: 0x3a432a, roughness: 0.84, metalness: 0.16 });
          const hideMat = new T.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.8 });
          const jacketMat = new T.MeshStandardMaterial({ color: 0x4f4b33, roughness: 0.95 });
          const limb = (g, a, b, r0, r1, mat) => {
            const v = new T.Vector3(...b).sub(new T.Vector3(...a));
            const m = mk(new T.CylinderGeometry(r1, r0, v.length(), 10), mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
            m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); g.add(m);
          };
          const ball = (g, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mk(new T.SphereGeometry(r, 14, 10), mat, x, y, z); m.scale.set(sx, sy, sz); g.add(m); };
          // origin is the base of the neck; hands are offsets from it
          function addSolidCrew(x, y, z, left, right) {
            const g = new T.Group();
            g.position.set(x, y, z);
            g.userData.solidCrew = 1;
            limb(g, [0, -0.42, 0], [0, -0.06, 0], 0.11, 0.15, jacketMat);
            ball(g, 0.15, jacketMat, 0, -0.08, 0, 1.15, 0.6, 0.8);
            addBox(g, 0.25, 0.05, 0.19, leather, 0, -0.40, 0);
            addBox(g, 0.012, 0.30, 0.012, dark, 0, -0.21, 0.125);
            limb(g, [0, -0.04, 0], [0, 0.07, 0], 0.045, 0.042, skinMat);
            ball(g, 0.085, skinMat, 0, 0.14, 0, 0.9, 1.1, 0.95);
            ball(g, 0.018, skinMat, 0, 0.13, 0.085);
            for (const s of [-1, 1]) {
              ball(g, 0.011, dark, s * 0.03, 0.155, 0.076);
              ball(g, 0.042, hideMat, s * 0.086, 0.14, -0.005, 0.6, 1.2, 1);
              ball(g, 0.024, opticMat, s * 0.033, 0.212, 0.09, 1.2, 0.8, 0.5);
              const h = s < 0 ? left : right, sh = [s * 0.18, -0.10, 0];
              const el = [(sh[0] + h[0]) / 2 + s * 0.08, (sh[1] + h[1]) / 2 - 0.09, (sh[2] + h[2]) / 2];
              limb(g, sh, el, 0.06, 0.045, jacketMat); ball(g, 0.046, jacketMat, ...el);
              limb(g, el, h, 0.045, 0.032, jacketMat); ball(g, 0.036, hideMat, ...h);
              limb(g, [s * 0.08, -0.42, 0], [s * 0.10, -0.66, 0.14], 0.075, 0.055, khakiMat);
              limb(g, [s * 0.10, -0.66, 0.14], [s * 0.10, -0.86, 0.12], 0.055, 0.045, khakiMat);
            }
            g.add(mk(new T.SphereGeometry(0.103, 16, 8, 0, PI * 2, 0, PI * 0.5), helmMat, 0, 0.185, -0.005));
            addBox(g, 0.19, 0.02, 0.02, dark, 0, 0.212, 0.082);
            tu.add(g);
            return g;
          }
          // floor boards and seats
          addBox(tu, 1.50, 0.03, 1.00, interior, 0, 0.19, -0.30);
          for (let i = -3; i <= 3; i++) addBox(tu, 0.025, 0.012, 0.96, wornSteel, i * 0.21, 0.21, -0.30);
          for (const [x, y, z] of [[0.48, 0.30, 0.00], [-0.46, 0.44, -0.34]]) {
            addCyl(tu, 0.035, 0.05, y - 0.18, dark, x, (y + 0.18) / 2, z, 0, 0, 8);
            addCyl(tu, 0.15, 0.15, 0.06, leather, x, y, z, 0, 0, 14);
          }
          // radio set in the bustle
          addBox(tu, 0.44, 0.24, 0.24, oliveDk, -0.05, 0.50, -1.56);
          for (let i = 0; i < 4; i++) addCyl(tu, 0.028, 0.028, 0.03, dark, -0.20 + i * 0.10, 0.53, -1.43, PI / 2, 0, 10);
          addBox(tu, 0.16, 0.05, 0.01, opticMat, -0.05, 0.45, -1.435);
          // wall racks of rounds and stowage
          for (let i = 0; i < 4; i++) {
            round76(tu, -0.90, 0.24, -0.62 + i * 0.12);
            addBox(tu, 0.14, 0.18, 0.24, oliveDk, 0.86, 0.34, -0.95 + (i % 2) * 0.28);
          }
          for (const y of [0.34, 0.50]) addBox(tu, 0.02, 0.025, 0.50, dark, -0.84, y, -0.44);
          addCyl(tu, 0.055, 0.055, 0.26, new T.MeshStandardMaterial({ color: 0x7a2a20 }), 0.94, 0.42, -0.30, 0, 0, 12);
          // gunner's handwheels and sight
          for (const x of [0.28, 0.46]) tu.add(mk(new T.TorusGeometry(0.075, 0.012, 8, 18), wornSteel, x, 0.52, 0.42));
          addBox(tu, 0.10, 0.10, 0.34, dark, 0.34, 0.68, 0.48);
          // commander on the .50 cal, gunner at his sight, loader holding a round
          addSolidCrew(0.56, 1.00, -1.24, [-0.035, 0.02, 0.15], [0.075, 0.02, 0.15]);
          addSolidCrew(0.42, 0.66, 0.08, [-0.16, -0.18, 0.30], [0.06, -0.20, 0.30]);
          const ld = addSolidCrew(-0.46, 0.90, -0.22, [-0.14, -0.22, 0.30], [0.16, -0.22, 0.30]);
          round76(ld, -0.22, -0.19, 0.31, -PI / 2);

          const gun = new T.Group();
          gun.position.set(0, 0.44, 0.78);
          tu.add(gun);
          addBox(gun, 0.92, 0.48, 0.12, oliveDk, 0, 0, -0.02);
          const mantlet = addCyl(gun, 0.24, 0.24, 0.76, oliveDk, 0, 0, 0.04, 0, PI / 2, 20);
          mantlet.userData.isTurret = true; armorMeshes.push(mantlet);
          addCyl(gun, 0.20, 0.20, 0.92, oliveDk, 0, 0, 0.12, 0, PI / 2, 14);
          const cover = mk(new T.CylinderGeometry(0.15, 0.34, 0.42, 4).rotateY(PI / 4).rotateX(PI / 2), new T.MeshStandardMaterial({ color: 0x57523a, roughness: 1 }), 0, 0, 0.36);
          cover.scale.x = 1.5; gun.add(cover);
          const breechMesh = addBox(gun, 0.32, 0.26, 0.72, breechMat, 0, 0, -0.44);
          for (const x of [-0.20, 0.20]) addBox(gun, 0.03, 0.05, 0.70, steel, x, -0.08, -0.62);
          addBox(gun, 0.43, 0.20, 0.04, leather, 0, -0.08, -0.98);
          addCyl(gun, 0.13, 0.13, 0.72, oliveDk, 0, 0, 0.42, PI / 2, 0, 14);
          const barrel = new T.Group();
          gun.add(barrel);
          addCyl(barrel, 0.062, 0.092, 2.95, olive, 0, 0, 1.65, PI / 2, 0, 16);
          for (const z of [3.14, 3.28]) addCyl(barrel, 0.105, 0.105, 0.08, muzzleTipMat, 0, 0, z, PI / 2, 0, 14);
          addCyl(barrel, 0.065, 0.065, 0.22, dark, 0, 0, 3.21, PI / 2, 0, 12);
          const mz = new T.Object3D(); mz.position.z = 3.34; barrel.add(mz);
          const brokenBarrel = makeBrokenBarrel(barrel, 0.08, 3.12, olive, soot);

          const mkr = [
            makeCrewFigure(tu, 0.56, 1.14, -1.24, { seated: true, scale: 0.72 }),
            makeCrewFigure(tu, -0.46, 1.04, -0.22, { seated: true, scale: 0.72 }),
            makeCrewFigure(hull, -0.52, 1.18, 1.55, { seated: true, scale: 0.72 }),
            makeCrewFigure(tu, 0.42, 0.80, 0.08, { seated: true, scale: 0.72 }),
            makeCrewFigure(hull, 0.52, 1.18, 1.55, { seated: true, scale: 0.72 }),
          ];
          const { eng, rack } = addModulesXray(hull, [0, 0.98, -1.85], [0, 0.72, 0.15]);
          const ammoRacks = [
            addAmmoRackBox(hull, [-0.72, 0.88, -0.10], { rows: 2, cols: 4, shellR: 0.042, shellLen: 0.42, horiz: true, name: 'Left Sponson Rack' }),
            addAmmoRackBox(hull, [0.72, 0.88, -0.10], { rows: 2, cols: 4, shellR: 0.042, shellLen: 0.42, horiz: true, name: 'Right Sponson Rack' }),
            addAmmoRackBox(tu, [0.0, 0.36, -0.96], { rows: 1, cols: 5, shellR: 0.040, shellLen: 0.40, horiz: false, name: 'Turret Bustle Ready Rack' }),
          ];
          return finalizeRig({ root, hull, tu, gun, barrel, brokenBarrel, breechMesh, mz, wh, tx, mkr, eng, rack, ammoRacks, antennas, armorMeshes });
        }

        // 1. Pz.Kpfw. IV Ausf. H (Germany, 1943)
        function buildPzIV() {
          const root = new T.Group(), hull = new T.Group(), wh = [], tx = [], antennas = [], armorMeshes = [];
          root.add(hull);
          const { wood, steel, wornSteel, dark, soot, muzzleTipMat, rubber, gunMat, breechMat, opticMat, lensMat, cableMat } = makeSharedMats();
          const cv = document.createElement('canvas'); cv.width = cv.height = 512;
          const c2 = cv.getContext('2d');
          c2.fillStyle = '#948763'; c2.fillRect(0, 0, 512, 512);
          let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          c2.lineCap = 'round';
          for (let i = 0; i < 34; i++) {
            const x = rnd() * 512, y = rnd() * 512, len = 60 + rnd() * 130, bend = rnd() * 70 - 35, w = 10 + rnd() * 30;
            c2.strokeStyle = i % 5 < 3 ? '#5b4a39' : '#586044'; c2.lineWidth = w;
            for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
              c2.beginPath(); c2.moveTo(x + dx, y + dy); c2.quadraticCurveTo(x + dx + bend, y + dy + len / 2, x + dx + bend * 0.3 + 25, y + dy + len); c2.stroke();
            }
          }
          for (let i = 0; i < 2500; i++) { c2.fillStyle = 'rgba(40,30,15,0.12)'; c2.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
          const camoTex = new T.CanvasTexture(cv);
          camoTex.wrapS = camoTex.wrapT = T.RepeatWrapping;
          
          const dunkel = new T.MeshStandardMaterial({ map: camoTex, roughness: 0.86, metalness: 0.12 });
          const skirtMat = dunkel;
          const dunkelDk = makeArmorMat(0x746a4d, { roughness: 0.88, metalness: 0.12, weathering: 0.14, camo: false });
          const wheelYellow = new T.MeshStandardMaterial({ color: 0x8a7e5c, roughness: 0.8, metalness: 0.15 });
          const slab = (pts, w, mat) => {
            const g = ext(pts, w, 0.02); g.rotateY(-PI / 2); g.translate(w / 2, 0, 0);
            const m = mk(g, mat, 0, 0, 0); m.userData.isTurret = false; hull.add(m); armorMeshes.push(m); return m;
          };
          slab([[-2.62, 0.50], [2.80, 0.50], [3.08, 0.93], [2.88, 1.055], [2.14, 1.12], [-2.62, 1.12]], 2.10, dunkel);
          slab([[-0.95, 1.12], [2.14, 1.12], [2.08, 1.62], [-0.95, 1.62]], 2.70, dunkel);
          slab([[-2.60, 1.12], [-0.95, 1.12], [-0.95, 1.50], [-2.42, 1.50]], 2.70, dunkel);
          // glacis brake hatches and side vision ports
          for (const s of [-1, 1]) {
            addBox(hull, 0.54, 0.04, 0.44, dunkelDk, s * 0.55, 1.115, 2.50, 0.087);
            addBox(hull, 0.03, 0.13, 0.30, dunkelDk, s * 1.375, 1.42, 1.72);
            addBox(hull, 0.02, 0.025, 0.22, dark, s * 1.392, 1.43, 1.72);
          }
          addSpareLinks(hull, 6, 0.36, steel, wornSteel, 0, 0.72, 3.04, -0.26, 0, 0);
          addSpareLinks(hull, 6, 0.36, steel, wornSteel, 0, 0.92, 3.10, -0.20, 0, 0);
          addBox(hull, 1.24, 0.035, 0.04, dark, 0, 0.72, 3.07, -0.26);

          const upA = Math.atan2(0.06, 0.50);
          const upZ = (y) => 2.14 - 0.06 * (y - 1.12) / 0.50 + 0.02;
          const onUp = (x, y, off) => [x, y + off * Math.sin(upA), upZ(y) + off * Math.cos(upA)];
          {
            const p = onUp(0.60, 1.37, 0.045);
            addBox(hull, 0.56, 0.26, 0.09, dunkelDk, p[0], p[1], p[2], -upA);
            const sl = onUp(0.60, 1.36, 0.096);
            addBox(hull, 0.36, 0.045, 0.012, dark, sl[0], sl[1], sl[2], -upA);
            const gl = onUp(0.60, 1.36, 0.101);
            addBox(hull, 0.32, 0.016, 0.006, opticMat, gl[0], gl[1], gl[2], -upA);
          }
          {
            const c = onUp(-0.58, 1.37, 0.0);
            addCyl(hull, 0.165, 0.175, 0.05, dunkelDk, c[0], c[1], c[2] + 0.02, PI / 2 - upA, 0, 20);
            const ball = onUp(-0.58, 1.37, 0.075);
            hull.add(mk(new T.SphereGeometry(0.115, 16, 12), dunkelDk, ball[0], ball[1], ball[2]));
            const m = onUp(-0.58, 1.375, 0.19);
            addCyl(hull, 0.018, 0.020, 0.26, gunMat, m[0], m[1], m[2] + 0.12, PI / 2, 0, 8);
          }
          for (const hx of [-0.58, 0.58]) {
            addBox(hull, 0.60, 0.06, 0.50, dunkelDk, hx, 1.655, 1.70);
          }
          addBox(hull, 1.40, 0.05, 0.78, dunkelDk, 0, 1.515, -1.62);
          for (const gx of [-0.46, 0.46]) {
            for (let i = 0; i < 5; i++) addBox(hull, 0.50, 0.02, 0.05, dark, gx, 1.545, -1.38 - i * 0.12);
          }

          for (const s of [-1, 1]) {
            addBox(hull, 0.52, 0.05, 5.40, dunkelDk, s * 1.42, 1.12, 0.10);
            addBox(hull, 0.54, 0.24, 0.06, dunkelDk, s * 1.42, 1.02, 2.84, -0.45);
            if (s < 0) {
              addHeadlight(hull, s * 1.38, 1.26, 2.34, lensMat, steel, dark);
              addBox(hull, 0.26, 0.14, 0.38, wood, s * 1.50, 1.21, -2.18);
            } else {
              addBox(hull, 0.50, 0.04, 0.96, dark, s * 1.40, 1.15, -1.70);
              for (const rz of [-1.45, -1.96]) {
                const spw = addDetailedWheel(hull, 0.22, 0.18, rubber, dunkelDk, wornSteel, s * 1.50, 1.24, rz, s);
                spw.rotation.z = PI / 2;
              }
            }
            addPioneerTool(hull, s * 1.42, 1.19, -0.78, wood, steel, dark);
            addTowCable(hull, cableMat, [[s * 1.40, 1.18, 1.6], [s * 1.42, 1.16, 0.2], [s * 1.41, 1.17, -1.2], [s * 1.39, 1.15, -2.2]]);
            addBox(hull, 0.06, 0.055, 5.10, steel, s * 1.63, 1.14, 0.12);

            const edges = [-2.62, -1.55, -0.48, 0.59, 1.66, 2.82];
            for (let i = 0; i < 5; i++) {
              const z0 = edges[i] + 0.008, z1 = edges[i + 1] - 0.008;
              const pts = i === 4 ? [[z0, 0.54], [z1 - 0.34, 0.54], [z1, 0.90], [z1, 1.24], [z1 - 0.24, 1.42], [z0, 1.42]]
                : i === 0 ? [[z0 + 0.26, 0.54], [z1, 0.54], [z1, 1.42], [z0, 1.42], [z0, 0.84]]
                : [[z0, 0.54], [z1, 0.54], [z1, 1.42], [z0, 1.42]];
              const g = ext(pts, 0.035); g.rotateY(-PI / 2); g.translate(s * 1.72 + 0.0175, 0, 0);
              const seg = mk(g, skirtMat); seg.userData.isTurret = false; hull.add(seg); armorMeshes.push(seg);
              for (const z of [z0 + 0.14, z1 - 0.14]) addBox(hull, 0.30, 0.035, 0.05, dark, s * 1.56, 1.36, z);
            }

            const trackPath = (d) => {
              const arc = (zc, yc, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const q = (a0 + (a1 - a0) * i / 8) * PI / 180; return [zc + Math.cos(q) * (r - d), yc + Math.sin(q) * (r - d)]; });
              return [...arc(2.60, 0.57, 0.38, 90, -50), [2.05, 0.02 + d], [-1.72, 0.02 + d], ...arc(-2.32, 0.55, 0.37, -120, -270)];
            };
            addRoundedTrack(hull, 2.98, -2.69, 0.02, 0.95, 1.44, 0.48, tx, s, steel, rubber, 26, trackPath);
            for (let pair = 0; pair < 4; pair++) {
              const z0 = -1.66 + pair * 1.04;
              for (const dz of [0, 0.47]) wh.push(addDetailedWheel(hull, 0.235, 0.36, rubber, wheelYellow, dark, s * 1.44, 0.34, z0 + dz, s));
              addBox(hull, 0.07, 0.14, 0.30, dunkelDk, s * 1.65, 0.44, z0 + 0.235);
              for (let k = 0; k < 3; k++) addBox(hull, 0.04, 0.028, 0.56 - k * 0.12, dark, s * 1.66, 0.36 - k * 0.032, z0 + 0.235);
            }
            for (let i = 0; i < 4; i++) {
              const rr = mk(new T.CylinderGeometry(0.075, 0.075, 0.36, 10).rotateZ(PI / 2), steel, s * 1.44, 0.77, -1.45 + i * 1.04);
              rr.userData.r = 0.075; hull.add(rr); wh.push(rr);
            }
            const spk = makeSprocket(0.36, 0.42, wheelYellow, dark, 18); spk.position.set(s * 1.44, 0.57, 2.60); hull.add(spk); wh.push(spk);
            const idl = mk(new T.CylinderGeometry(0.33, 0.33, 0.40, 14).rotateZ(PI / 2), wheelYellow, s * 1.44, 0.55, -2.32);
            idl.userData.r = 0.33; hull.add(idl);
            for (let k = 0; k < 4; k++) idl.add(mk(new T.BoxGeometry(0.43, 0.56, 0.03).rotateX(k * PI / 4), dark)); wh.push(idl);
          }

          addCyl(hull, 0.15, 0.15, 1.56, dark, 0, 1.02, -2.76, 0, PI / 2, 12);
          for (const bx of [-0.54, 0.54]) addExhaustPipe(hull, dunkelDk, dark, soot, bx * 0.6, 1.10, -2.86, 0.24, 0);

          const tu = new T.Group();
          tu.position.set(0, 1.62, 0.08);
          hull.add(tu);
          const lo = [[0.60, 0.92], [1.00, 0.52], [1.00, -0.46], [0.76, -1.00], [-0.76, -1.00], [-1.00, -0.46], [-1.00, 0.52], [-0.60, 0.92]];
          const hi = [[0.54, 0.78], [0.86, 0.46], [0.86, -0.46], [0.66, -0.94], [-0.66, -0.94], [-0.86, -0.46], [-0.86, 0.46], [-0.54, 0.78]];
          const L = lo.map(([x, z]) => [x, 0.02, z]), H = hi.map(([x, z]) => [x, 0.76, z]), pos = [], uv = [];
          const tri = (...t) => t.forEach((v) => { pos.push(...v); uv.push((v[0] + v[2]) * 0.4, v[1] * 0.4 + v[2] * 0.2); });
          for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; tri(L[i], L[j], H[j]); tri(L[i], H[j], H[i]); }
          for (let i = 1; i < 7; i++) tri(H[0], H[i], H[i + 1]);
          const p4TuGeo = new T.BufferGeometry();
          p4TuGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
          p4TuGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          p4TuGeo.computeVertexNormals();
          const tuMain = mk(p4TuGeo, dunkel, 0, 0, 0); tuMain.material.side = T.DoubleSide;
          tuMain.userData.isTurret = true; tu.add(tuMain); armorMeshes.push(tuMain);
          for (const s of [-1, 1]) {
            addBox(tu, 0.03, 0.46, 0.52, dunkelDk, s * 0.93, 0.40, -0.14, 0, 0, s * 0.187);
            addBox(tu, 0.02, 0.04, 0.18, dark, s * 0.935, 0.52, -0.14, 0, 0, s * 0.187);
          }
          addCyl(tu, 0.12, 0.12, 0.04, dunkelDk, 0.40, 0.78, 0.30, 0, 0, 14);
          addCyl(tu, 0.34, 0.38, 0.22, dunkelDk, 0, 0.86, -0.52, 0, 0, 20);
          for (let i = 0; i < 6; i++) { const q = i * PI / 3; addBox(tu, 0.13, 0.07, 0.04, opticMat, Math.sin(q) * 0.355, 0.88, -0.52 + Math.cos(q) * 0.355, 0, q, 0); }
          addCyl(tu, 0.28, 0.30, 0.06, dunkel, 0, 1.00, -0.52, 0, 0, 20);
          addBox(tu, 0.012, 0.012, 0.56, dark, 0, 1.035, -0.52);
          const rail = mk(new T.TorusGeometry(0.33, 0.018, 8, 28), dark, 0, 0.99, -0.52); rail.rotation.x = PI / 2; tu.add(rail);
          addCyl(tu, 0.022, 0.028, 0.24, dark, 0, 1.10, -0.20, 0, 0, 8);
          addBox(tu, 0.06, 0.08, 0.36, gunMat, 0, 1.24, -0.22);
          addBox(tu, 0.045, 0.09, 0.22, wood, 0, 1.22, -0.50);
          addCyl(tu, 0.026, 0.026, 0.34, dark, 0, 1.25, 0.12, PI / 2, 0, 10);
          addCyl(tu, 0.012, 0.012, 0.22, gunMat, 0, 1.25, 0.39, PI / 2, 0, 8);
          addCyl(tu, 0.06, 0.06, 0.09, gunMat, -0.09, 1.20, -0.20, 0, PI / 2, 14);
          const rommel = new T.Group();
          rommel.position.set(0, 0.44, -1.16);
          const rBody = addBox(rommel, 1.44, 0.40, 0.36, dunkelDk, 0, 0, 0);
          rBody.userData.isTurret = true; armorMeshes.push(rBody);
          addBox(rommel, 1.48, 0.05, 0.40, dunkel, 0, 0.22, 0);
          for (const rx of [-0.46, 0, 0.46]) addBox(rommel, 0.04, 0.36, 0.025, dunkel, rx, -0.01, -0.19);
          tu.add(rommel);

          for (const s of [-1, 1]) {
            addBox(tu, 0.14, 0.06, 0.10, dark, s * 0.84, 0.62, 0.68);
            for (let t = 0; t < 3; t++) addCyl(tu, 0.032, 0.032, 0.18, steel, s * (0.80 + t * 0.04), 0.66, 0.76, 0.92, s * -0.18, 8);
          }

          const plate = (w, h, d, x, y, z, ry = 0) => { const m = addBox(tu, w, h, d, skirtMat, x, y, z, 0, ry, 0); m.userData.isTurret = true; armorMeshes.push(m); };
          const nc = document.createElement('canvas'); nc.width = 512; nc.height = 192;
          const n2 = nc.getContext('2d');
          for (const [w, h, col] of [[150, 54, '#cfc9b4'], [54, 150, '#cfc9b4'], [140, 28, '#24231d'], [28, 140, '#24231d']]) { n2.fillStyle = col; n2.fillRect(90 - w / 2, 96 - h / 2, w, h); }
          n2.font = 'bold 140px Arial'; n2.textAlign = 'center'; n2.textBaseline = 'middle';
          n2.lineWidth = 12; n2.strokeStyle = '#cfc9b4'; n2.strokeText('824', 338, 102);
          n2.fillStyle = '#7d3027'; n2.fillText('824', 338, 102);
          // chips and scratches let the camouflage show through the paint
          n2.globalCompositeOperation = 'destination-out';
          let k = 11; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
          for (let i = 0; i < 2600; i++) { n2.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`; n2.fillRect(r() * 512, r() * 192, 1 + r() * 5, 1 + r() * 3); }
          const markTex = new T.CanvasTexture(nc);
          if ('colorSpace' in markTex) markTex.colorSpace = camoTex.colorSpace; else markTex.encoding = camoTex.encoding;
          const markMat = new T.MeshStandardMaterial({ map: markTex, transparent: true, opacity: 0.94, roughness: 0.86, metalness: 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          for (const s of [-1, 1]) {
            plate(0.035, 0.66, 0.74, s * 1.22, 0.36, 0.13);
            plate(0.035, 0.66, 0.74, s * 1.22, 0.36, -0.61);
            plate(0.035, 0.66, 0.70, s * 1.00, 0.36, -1.23, s * 0.667);
            for (const z of [0.30, -0.50]) addBox(tu, 0.30, 0.03, 0.04, dark, s * 1.07, 0.62, z);
            const mark = mk(new T.PlaneGeometry(1.12, 0.42), markMat, s * 1.2378, 0.38, -0.24);
            mark.rotation.y = s * PI / 2; tu.add(mark);
                      }
          plate(1.58, 0.66, 0.035, 0, 0.36, -1.47);
          addAnchoredAntenna(tu, antennas, -0.62, 0.76, -0.78, steel, dark, 2.15);

          const gun = new T.Group();
          gun.position.set(0, 0.42, 0.98);
          tu.add(gun);
          const mantlet = addBox(gun, 0.94, 0.50, 0.32, dunkelDk, 0, 0, 0.0);
          mantlet.userData.isTurret = true; armorMeshes.push(mantlet);
          addCyl(gun, 0.25, 0.27, 0.14, dunkelDk, 0, 0, 0.22, PI / 2, 0, 18);
          const breechMesh = addBox(gun, 0.36, 0.32, 0.76, breechMat, 0, 0, -0.46);
          addCyl(gun, 0.15, 0.15, 0.70, dunkel, 0, 0, 0.50, PI / 2, 0, 14);
          const barrel = new T.Group();
          gun.add(barrel);
          addCyl(barrel, 0.085, 0.11, 3.85, dunkel, 0, 0, 2.05, PI / 2, 0, 16);
          addCyl(barrel, 0.085, 0.085, 0.42, dunkelDk, 0, 0, 4.14, PI / 2, 0, 14);
          for (const z of [4.02, 4.24]) addCyl(barrel, 0.145, 0.145, 0.10, dunkelDk, 0, 0, z, PI / 2, 0, 16);
          addCyl(barrel, 0.05, 0.05, 0.02, soot, 0, 0, 4.355, PI / 2, 0, 12);
          const mz = new T.Object3D(); mz.position.z = 4.42; barrel.add(mz);
          const brokenBarrel = makeBrokenBarrel(barrel, 0.105, 4.18, dunkel, soot);

          const mkr = [
            makeCrewFigure(tu, 0, 0.84, -0.42, { seated: true, scale: 0.74 }),
            makeCrewFigure(tu, -0.42, 0.66, 0.30, { seated: true, scale: 0.74 }),
            makeCrewFigure(hull, -0.56, 1.36, 1.55, { seated: true, scale: 0.72 }),
            makeCrewFigure(tu, 0.42, 0.66, 0.16, { seated: true, scale: 0.74 }),
            makeCrewFigure(hull, 0.56, 1.36, 1.55, { seated: true, scale: 0.72 }),
          ];
          const { eng, rack } = addModulesXray(hull, [0, 1.02, -1.85], [0, 0.78, 0.15]);
          const ammoRacks = [
            addAmmoRackBox(hull, [-0.82, 1.08, -0.05], { rows: 2, cols: 5, shellR: 0.040, shellLen: 0.44, horiz: true, name: 'Left Hull Sponson Rack' }),
            addAmmoRackBox(hull, [0.82, 1.08, -0.05], { rows: 2, cols: 5, shellR: 0.040, shellLen: 0.44, horiz: true, name: 'Right Hull Sponson Rack' }),
            addAmmoRackBox(hull, [0.0, 0.78, 0.88], { rows: 2, cols: 4, shellR: 0.040, shellLen: 0.44, horiz: true, name: 'Front Hull Floor Rack' }),
          ];
          root.updateMatrixWorld(true);
          const wp = new T.Vector3();
          // wheels, sprockets and rollers stay solid yellow
          // same paint as the camo's base coat, minus the streaks
          const bc = document.createElement('canvas'); bc.width = bc.height = 4;
          const b2 = bc.getContext('2d'); b2.fillStyle = '#948763'; b2.fillRect(0, 0, 4, 4);
          const baseTex = new T.CanvasTexture(bc);
          if ('colorSpace' in baseTex) baseTex.colorSpace = camoTex.colorSpace; else baseTex.encoding = camoTex.encoding;
          const baseCoat = new T.MeshStandardMaterial({ map: baseTex, roughness: dunkel.roughness, metalness: dunkel.metalness });
          const wheelParts = new Set();
          wh.forEach((w) => w.traverse((part) => {
            wheelParts.add(part);
            const m = part.material;
            if (!part.isMesh || !m || part.userData.mk) return;
            const paint = (dunkelDk.map ? m.map === dunkelDk.map : m.color.getHex() === dunkelDk.color.getHex()) || (!m.map && [wheelYellow, steel].some((x) => m.color.getHex() === x.color.getHex()));
            if (paint) part.material = baseCoat.clone();
          }));
          root.traverse((o) => {
            if (!o.isMesh || !o.material || o.userData.mk || wheelParts.has(o)) return;
            const m = o.material;
            const painted = (dunkelDk.map ? m.map === dunkelDk.map : m.color.getHex() === dunkelDk.color.getHex()) || (!m.map && m.color.getHex() === wheelYellow.color.getHex());
            if (painted) { const side = m.side; o.material = dunkel.clone(); o.material.side = side; }
            if (o.material.map !== camoTex) return;
            o.geometry = o.geometry.clone();
            const pos = o.geometry.attributes.position, uv = new Float32Array(pos.count * 2);
            for (let i = 0; i < pos.count; i++) {
              wp.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
              uv[i * 2] = (wp.z + wp.x * 0.8) * 0.36; uv[i * 2 + 1] = (wp.y + wp.x * 0.3) * 0.5;
            }
            o.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
          });
          return finalizeRig({ root, hull, tu, gun, barrel, brokenBarrel, breechMesh, mz, wh, tx, mkr, eng, rack, ammoRacks, antennas, armorMeshes });
        }

        // 2. IS-2 Model 1944 (USSR, 1944)
        function buildIS2() {
          const root = new T.Group(), hull = new T.Group(), wh = [], tx = [], antennas = [], armorMeshes = [];
          root.add(hull);
          const { steel, wornSteel, dark, soot, rubber, gunMat, breechMat, opticMat, lensMat, cableMat } = makeSharedMats();
          const soviet = makeArmorMat(0x55633a, { roughness: 0.86, metalness: 0.12, weathering: 0.22, camo: false });
          const sovietDk = makeArmorMat(0x404a2a, { roughness: 0.88, metalness: 0.12, weathering: 0.18, camo: false });
          const sovietCast = makeArmorMat(0x55633a, { roughness: 0.84, metalness: 0.14, weathering: 0.22, castIron: true, bumpScale: 0.030, camo: false });
          const cv = document.createElement('canvas'); cv.width = cv.height = 512;
          const c2 = cv.getContext('2d'); c2.fillStyle = '#667042'; c2.fillRect(0, 0, 512, 512);
          let seed = 23; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          for (let i = 0; i < 16; i++) {
            const x = rand() * 512, y = rand() * 512, rx = 35 + rand() * 60, ry = 25 + rand() * 45, an = rand() * PI;
            c2.fillStyle = 'rgba(164,142,88,0.85)';
            for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { c2.beginPath(); c2.ellipse(x + dx, y + dy, rx, ry, an, 0, PI * 2); c2.fill(); }
          }
          for (let i = 0; i < 6000; i++) { c2.fillStyle = i % 3 ? 'rgba(30,24,14,0.22)' : 'rgba(170,150,110,0.18)'; c2.fillRect(rand() * 512, rand() * 512, 1 + rand() * 3, 1 + rand() * 3); }
          const camoTex = new T.CanvasTexture(cv); camoTex.wrapS = camoTex.wrapT = T.RepeatWrapping;
          
          const camo = new T.MeshStandardMaterial({ map: camoTex, roughness: 0.85, metalness: 0.14 });
          const slab = (pts, w) => {
            const g = ext(pts, w, 0.025); g.rotateY(-PI / 2); g.translate(w / 2, 0, 0);
            const m = mk(g, soviet); m.userData.isTurret = false; hull.add(m); armorMeshes.push(m);
          };
          slab([[-2.75, 0.50], [2.60, 0.50], [2.98, 0.92], [2.78, 1.05], [-2.90, 1.05]], 2.10);
          slab([[-2.70, 1.05], [2.78, 1.05], [1.95, 1.50], [-1.05, 1.50], [-1.16, 1.40], [-2.60, 1.37], [-2.90, 1.10]], 2.56);

          // front plate: driver's visor, headlight, tow hooks, spare links
          const gy = (z) => 1.50 - (z - 1.95) * 0.542;
          addBox(hull, 0.34, 0.15, 0.20, sovietDk, 0, gy(2.22) + 0.04, 2.22, 0.50);
          addBox(hull, 0.24, 0.04, 0.02, opticMat, 0, gy(2.31) + 0.07, 2.31, 0.50);
          addHeadlight(hull, -0.62, gy(2.35) + 0.10, 2.35, lensMat, steel, dark);
          addCyl(hull, 0.07, 0.07, 0.09, sovietDk, -0.84, gy(2.38) + 0.06, 2.38, PI / 2, 0, 14);
          const wheelM = new T.MeshStandardMaterial({ color: 0x404a26, roughness: 0.9, metalness: 0.1 });
          const wheelD = new T.MeshStandardMaterial({ color: 0x2c2b21, roughness: 0.9, metalness: 0.2 });
          const rust = new T.MeshStandardMaterial({ color: 0x6e482b, roughness: 0.85, metalness: 0.35 });
          for (const x of [-0.55, 0.55]) {
            addBox(hull, 0.13, 0.28, 0.12, wheelD, x, 0.82, 2.93, -0.7);
            addCyl(hull, 0.06, 0.06, 0.20, dark, x, 0.72, 3.01, 0, PI / 2, 12);
            addBox(hull, 0.10, 0.16, 0.10, sovietDk, x, 0.90, -2.93);
          }

          // engine deck grilles, hatches and rear plate bolts
          for (const x of [-0.48, 0.48]) {
            addBox(hull, 0.92, 0.05, 1.00, dark, x, 1.40, -1.90);
            for (const e of [-0.45, 0.45]) addBox(hull, 0.05, 0.08, 1.04, sovietDk, x + e, 1.42, -1.90);
            for (let i = 0; i < 9; i++) addBox(hull, 0.88, 0.025, 0.075, sovietDk, x, 1.445, -2.34 + i * 0.11, -0.35);
          }
          for (const x of [-1.11, 1.11]) {
            addBox(hull, 0.28, 0.02, 0.95, wheelD, x, 1.40, -1.90);
            for (let i = 0; i < 10; i++) addBox(hull, 0.28, 0.012, 0.012, steel, x, 1.415, -2.33 + i * 0.095);
            addBox(hull, 0.22, 0.14, 0.12, sovietDk, x * 0.62, 1.10, -2.92);
          }
          for (const x of [-0.45, 0.45]) addCyl(hull, 0.17, 0.17, 0.04, sovietDk, x, 1.39, -2.54, 0, 0, 16);
          for (let i = -4; i <= 4; i++) addCyl(hull, 0.03, 0.03, 0.04, sovietDk, i * 0.25, 1.20, -2.81, -0.85, 0, 8);

          for (const s of [-1, 1]) {
            addBox(hull, 0.68, 0.04, 5.30, sovietDk, s * 1.42, 1.07, -0.05);
            addBox(hull, 0.68, 0.035, 0.40, sovietDk, s * 1.42, 0.98, 2.76, 0.48);
            addBox(hull, 0.68, 0.035, 0.30, sovietDk, s * 1.42, 1.01, -2.82, -0.40);
            // external fuel drums, strapped to the fenders
            for (const z of [-0.95, -1.95]) {
              addCyl(hull, 0.17, 0.17, 0.82, soviet, s * 1.48, 1.26, z, PI / 2, 0, 18);
              for (const dz of [-0.26, 0.26]) addCyl(hull, 0.178, 0.178, 0.045, dark, s * 1.48, 1.26, z + dz, PI / 2, 0, 18);
            }
            addBox(hull, 0.34, 0.16, 0.62, sovietDk, s * 1.45, 1.17, 0.55);
            addTowCable(hull, cableMat, [[s * 1.30, 1.11, 2.1], [s * 1.34, 1.12, 1.2], [s * 1.31, 1.12, 0.1], [s * 1.30, 1.12, -0.4]]);

            const trackPath = (d) => {
              const arc = (zc, yc, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const q = (a0 + (a1 - a0) * i / 8) * PI / 180; return [zc + Math.cos(q) * (r - d), yc + Math.sin(q) * (r - d)]; });
              return [...arc(2.50, 0.60, 0.37, 90, -52), [1.95, 0.02 + d], [-1.92, 0.02 + d], ...arc(-2.45, 0.60, 0.39, -126, -270)];
            };
            addRoundedTrack(hull, 2.87, -2.84, 0.02, 0.98, 1.40, 0.65, tx, s, steel, rubber, 24, trackPath);
                        for (let i = 0; i < 6; i++) wh.push(addDetailedWheel(hull, 0.31, 0.40, wheelD, wheelM, dark, s * 1.40, 0.41, -1.82 + i * 0.73, s));
            for (let i = 0; i < 3; i++) {
              const rr = mk(new T.CylinderGeometry(0.11, 0.11, 0.38, 12).rotateZ(PI / 2), wheelM, s * 1.40, 0.79, -1.10 + i * 1.10);
              rr.userData.r = 0.11; hull.add(rr); wh.push(rr);
            }
            wh.push(addDetailedWheel(hull, 0.30, 0.38, wheelD, wheelM, dark, s * 1.40, 0.60, 2.48, s));
            const spk = makeSprocket(0.33, 0.42, wheelM, wheelD, 14); spk.position.set(s * 1.40, 0.61, -2.45); hull.add(spk); wh.push(spk);
          }

          // cast turret, lofted from rounded cross-sections
          const tu = new T.Group();
          tu.position.set(0, 1.50, 0.24);
          hull.add(tu);
          // [height, half width, front reach, rear reach]
          const levels = [[0.04, 1.00, 0.98, 1.20], [0.22, 1.25, 1.18, 1.62], [0.22, 1.25, 1.18, 1.62], [0.80, 0.94, 0.90, 1.36], [0.80, 0.94, 0.90, 1.36], [0.92, 0.72, 0.70, 1.10]];
          const surf = (q, a, bf, br) => {
            const sn = Math.sin(q), cs = Math.cos(q);
            return [a * (1 - 0.34 * Math.pow(Math.max(0, cs), 1.5)) * Math.sign(sn) * Math.pow(Math.abs(sn), 0.72), -0.08 + (cs > 0 ? bf : br) * Math.sign(cs) * Math.pow(Math.abs(cs), 0.72)];
          };
          const N = 48, pos = [], uv = [], idx = [];
          levels.forEach(([y, a, bf, br]) => {
            for (let i = 0; i <= N; i++) { const [x, z] = surf(i / N * PI * 2, a, bf, br); pos.push(x, y, z); uv.push(i / N * 4, y); }
          });
          for (let l = 0; l < levels.length - 1; l++) for (let i = 0; i < N; i++) {
            const p = l * (N + 1) + i, q = p + N + 1;
            idx.push(p, p + 1, q + 1, p, q + 1, q);
          }
          const top = pos.length / 3, last = (levels.length - 1) * (N + 1);
          pos.push(0, 0.94, -0.14); uv.push(0, 1);
          for (let i = 0; i < N; i++) idx.push(last + i, last + i + 1, top);
          const tg = new T.BufferGeometry();
          tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
          tg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          tg.setIndex(idx); tg.computeVertexNormals();
          const shell = mk(tg, sovietCast); shell.material.side = T.DoubleSide;
          shell.userData.isTurret = true; tu.add(shell); armorMeshes.push(shell);
          addCyl(tu, 0.98, 1.00, 0.08, sovietDk, 0, 0.02, -0.08, 0, 0, 40);

          // tactical number, built on the turret surface itself
          const nc = document.createElement('canvas'); nc.width = 256; nc.height = 128;
          const n2 = nc.getContext('2d');
          n2.font = 'bold 100px Arial'; n2.textAlign = 'center'; n2.textBaseline = 'middle'; n2.fillStyle = '#d2d0c2'; n2.fillText('286', 128, 68);
          n2.globalCompositeOperation = 'destination-out';
          let k = 5; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
          for (let i = 0; i < 900; i++) { n2.fillStyle = `rgba(0,0,0,${0.2 + rnd() * 0.6})`; n2.fillRect(rnd() * 256, rnd() * 128, 1 + rnd() * 4, 1 + rnd() * 3); }
          const numTex = new T.CanvasTexture(nc);
          const numMat = new T.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          for (const s of [-1, 1]) {
            const g = new T.PlaneGeometry(1, 1, 24, 6), p = g.attributes.position, u = g.attributes.uv;
            for (let i = 0; i < p.count; i++) {
              const q = s * 1.80 + (u.getX(i) - 0.5) * 1.05, y = 0.34 + u.getY(i) * 0.44;
              let l = 0; while (y > levels[l + 1][0]) l++;
              const A = levels[l], B = levels[l + 1], t = (y - A[0]) / (B[0] - A[0]);
              // follow the same straight facets as the shell
              const step = PI * 2 / N, w = ((q % (PI * 2)) + PI * 2) % (PI * 2), c = Math.floor(w / step), f = w / step - c;
              const at = (n) => surf(n * step, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, A[3] + (B[3] - A[3]) * t);
              const P = at(c), Q = at(c + 1), x = P[0] + (Q[0] - P[0]) * f, z = P[1] + (Q[1] - P[1]) * f, out = 1.004;
              p.setXYZ(i, x * out, y, -0.08 + (z + 0.08) * out);
            }
            g.computeVertexNormals();
            const m = mk(g, numMat); m.material.side = T.DoubleSide; tu.add(m);
          }

          // grab rails that follow the turret wall
          for (const s of [-1, 1]) {
            const rail = [1.15, 1.55, 1.95, 2.35].map((q) => { const [x, z] = surf(s * q, 1.21, 1.15, 1.58); return new T.Vector3(x, 0.33, z); });
            tu.add(mk(new T.TubeGeometry(new T.CatmullRomCurve3(rail), 16, 0.018, 6), dark));
          }
          const roof = new T.Group(); roof.position.y = 0.17; tu.add(roof);
          // commander's cupola (left rear) with DShK, loader's hatch, vent and rear ball MG
          const cupX = 0.46, cupZ = -0.50;
          addCyl(roof, 0.30, 0.34, 0.20, sovietCast, cupX, 0.80, cupZ, 0, 0, 24);
          for (let i = 0; i < 6; i++) { const q = i * PI / 3; addBox(roof, 0.11, 0.06, 0.03, opticMat, cupX + Math.sin(q) * 0.318, 0.82, cupZ + Math.cos(q) * 0.318, 0, q, 0); }
          addCyl(roof, 0.24, 0.26, 0.05, sovietDk, cupX, 0.92, cupZ, 0, 0, 24);
          addCyl(roof, 0.035, 0.045, 0.34, gunMat, cupX, 1.10, cupZ, 0, 0, 10);
          addBox(roof, 0.11, 0.13, 0.46, gunMat, cupX, 1.32, cupZ);
          addCyl(roof, 0.030, 0.034, 0.72, gunMat, cupX, 1.33, cupZ + 0.58, PI / 2, 0, 10);
          for (let i = 0; i < 7; i++) addCyl(roof, 0.048, 0.048, 0.016, dark, cupX, 1.33, cupZ + 0.32 + i * 0.05, PI / 2, 0, 12);
          addCyl(roof, 0.048, 0.048, 0.10, dark, cupX, 1.33, cupZ + 0.98, PI / 2, 0, 10);
          addBox(roof, 0.16, 0.18, 0.20, sovietDk, cupX + 0.14, 1.28, cupZ + 0.04);
          addBox(roof, 0.04, 0.07, 0.20, dark, cupX, 1.32, cupZ - 0.32);
          addCyl(roof, 0.24, 0.24, 0.05, sovietDk, -0.42, 0.755, -0.14, 0, 0, 24);
          addCyl(roof, 0.12, 0.16, 0.08, sovietCast, 0.02, 0.76, 0.24, 0, 0, 20);
          addBox(roof, 0.16, 0.10, 0.18, sovietDk, -0.34, 0.77, 0.30);
          tu.add(mk(new T.SphereGeometry(0.16, 18, 12), sovietCast, 0.30, 0.52, -1.52));
          addCyl(tu, 0.022, 0.026, 0.28, gunMat, 0.30, 0.52, -1.76, PI / 2, 0, 10);
          addAnchoredAntenna(tu, antennas, -0.44, 0.91, -0.56, steel, dark, 2.15);

          const gun = new T.Group();
          gun.position.set(0, 0.46, 0.98);
          tu.add(gun);
          const mantlet = addBox(gun, 0.84, 0.62, 0.22, sovietCast, 0, 0, 0.04);
          for (const x of [-0.34, 0.34]) for (const y of [-0.23, 0.23]) addCyl(gun, 0.028, 0.028, 0.04, sovietDk, x, y, 0.16, PI / 2, 0, 8);
          for (const x of [-0.40, 0.40]) addCyl(gun, 0.26, 0.26, 0.20, sovietCast, x, 0, 0.0, 0, PI / 2, 24);
          gun.add(mk(new T.TorusGeometry(0.24, 0.05, 10, 28), sovietDk, 0, 0, 0.18));
          mantlet.userData.isTurret = true; armorMeshes.push(mantlet);
          addCyl(gun, 0.22, 0.27, 0.36, sovietCast, 0, 0, 0.36, PI / 2, 0, 24);
          const breechMesh = addBox(gun, 0.42, 0.34, 0.90, breechMat, 0, 0, -0.52);
          const barrel = new T.Group();
          gun.add(barrel);
          addCyl(barrel, 0.125, 0.15, 1.30, soviet, 0, 0, 1.10, PI / 2, 0, 18);
          addCyl(barrel, 0.105, 0.125, 2.85, soviet, 0, 0, 3.15, PI / 2, 0, 18);
          addCyl(barrel, 0.105, 0.105, 0.46, sovietDk, 0, 0, 4.78, PI / 2, 0, 16);
          for (const z of [4.66, 4.92]) addCyl(barrel, 0.19, 0.19, 0.13, sovietDk, 0, 0, z, PI / 2, 0, 20).scale.x = 1.15;
          addCyl(barrel, 0.065, 0.065, 0.02, soot, 0, 0, 5.015, PI / 2, 0, 14);
          const mz = new T.Object3D(); mz.position.z = 5.08; barrel.add(mz);
          const brokenBarrel = makeBrokenBarrel(barrel, 0.125, 4.7, soviet, soot);

          const mkr = [
            makeCrewFigure(tu, cupX, 0.80, cupZ, { seated: true, scale: 0.74 }),
            makeCrewFigure(tu, -0.46, 0.62, 0.30, { seated: true, scale: 0.72 }),
            makeCrewFigure(hull, 0, 1.30, 1.65, { seated: true, scale: 0.72 }),
            makeCrewFigure(tu, 0.44, 0.62, 0.18, { seated: true, scale: 0.72 }),
            makeCrewFigure(hull, 0.48, 1.20, 1.02, { seated: true, scale: 0.70 }),
          ];
          const { eng, rack } = addModulesXray(hull, [0, 1.08, -2.02], [0, 0.86, 0.14]);
          const ammoRacks = [
            addAmmoRackBox(tu, [0.0, 0.36, -0.96], { rows: 1, cols: 4, shellR: 0.056, shellLen: 0.50, horiz: true, name: 'Turret Bustle 122mm Rack' }),
            addAmmoRackBox(hull, [-0.84, 0.96, 0.18], { rows: 2, cols: 3, shellR: 0.054, shellLen: 0.48, horiz: true, name: 'Left Hull Side Rack' }),
            addAmmoRackBox(hull, [0.84, 0.96, 0.18], { rows: 2, cols: 3, shellR: 0.054, shellLen: 0.48, horiz: true, name: 'Right Hull Side Rack' }),
          ];
          root.updateMatrixWorld(true);
          const wp = new T.Vector3();
          root.traverse((o) => {
            const m = o.material;
            if (!o.isMesh || !m || o.userData.mk || !m.map || ![soviet, sovietDk, sovietCast].some((x) => x.map === m.map)) return;
            const side = m.side; o.material = camo.clone(); o.material.side = side;
            o.geometry = o.geometry.clone();
            const at = o.geometry.attributes.position, st = new Float32Array(at.count * 2);
            for (let i = 0; i < at.count; i++) {
              wp.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
              st[i * 2] = (wp.z + wp.x * 0.7) * 0.34; st[i * 2 + 1] = (wp.y + wp.x * 0.4) * 0.45;
            }
            o.geometry.setAttribute('uv', new T.BufferAttribute(st, 2));
          });
          return finalizeRig({ root, hull, tu, gun, barrel, brokenBarrel, breechMesh, mz, wh, tx, mkr, eng, rack, ammoRacks, antennas, armorMeshes });
        }

        // 3. M4A3E8 Sherman "Easy Eight" (US, 1944)
        function buildM4A3E8() {
          const root = new T.Group(), hull = new T.Group(), wh = [], tx = [], antennas = [], armorMeshes = [];
          root.add(hull);
          const { canvas, leather, wood, steel, wornSteel, dark, soot, muzzleTipMat, rubber, gunMat, breechMat, opticMat, lensMat, brassMat, cableMat } = makeSharedMats();
          const olive = makeArmorMat(0x474e2b, { roughness: 0.86, metalness: 0.12, weathering: 0.16, camo: false });
          const oliveDk = makeArmorMat(0x383e22, { roughness: 0.88, metalness: 0.12, weathering: 0.14, camo: false });
          const oliveCast = makeArmorMat(0x474e2b, { roughness: 0.84, metalness: 0.14, weathering: 0.16, castIron: true, bumpScale: 0.026, camo: false });

          addBox(hull, 1.84, 0.68, 4.96, oliveDk, 0, 0.78, -0.02);
          const hullProfile = ext([[-2.78, 0.96], [-2.78, 1.56], [-2.48, 1.76], [1.26, 1.76], [2.46, 0.98], [2.46, 0.92]], 2.48, 0.03);
          hullProfile.rotateY(-PI / 2); hullProfile.translate(1.24, 0, 0);
          const hullBody = mk(hullProfile, olive, 0, 0, 0);
          hullBody.userData.isTurret = false; hull.add(hullBody); armorMeshes.push(hullBody);

          const trans = addCyl(hull, 0.36, 0.36, 1.84, oliveCast, 0, 0.82, 2.38, 0, PI / 2, 20);
          trans.userData.isTurret = false; armorMeshes.push(trans);
          addBox(hull, 1.84, 0.10, 0.18, oliveDk, 0, 1.14, 2.32, 0.35);

          for (const s of [-1, 1]) {
            addBox(hull, 0.56, 0.05, 5.16, oliveDk, s * 1.30, 1.03, -0.02);
            addBox(hull, 0.56, 0.22, 0.04, oliveDk, s * 1.30, 0.94, 2.58, -0.42);
            addBox(hull, 0.48, 0.09, 0.42, oliveDk, s * 0.66, 1.79, 1.12);
            addPeriscope(hull, oliveDk, opticMat, s * 0.66, 1.82, 1.24, 0);
            addGrabHandle(hull, steel, s * 0.66, 1.82, 0.98, 0.22);
            addHeadlight(hull, s * 0.96, 1.50, 2.02, lensMat, steel, dark);
            addPioneerTool(hull, s * 1.28, 1.48, -1.24, wood, steel, dark);
            addTowCable(hull, cableMat, [[s * 1.26, 1.26, 1.5], [s * 1.30, 1.22, 0.0], [s * 1.28, 1.25, -1.6]]);

            const trackPath = (d) => {
              const arc = (zc, a0, a1) => Array.from({ length: 9 }, (_, i) => { const q = (a0 + (a1 - a0) * i / 8) * PI / 180; return [zc + Math.cos(q) * (0.39 - d), 0.58 + Math.sin(q) * (0.39 - d)]; });
              return [...arc(2.36, 90, -52), [1.85, 0.02 + d], [-1.85, 0.02 + d], ...arc(-2.38, -126, -270)];
            };
            addRoundedTrack(hull, 2.75, -2.77, 0.02, 0.97, 1.26, 0.62, tx, s, steel, rubber, 22, trackPath);
            addBox(hull, 0.66, 0.34, 0.04, oliveDk, s * 1.26, 0.86, -2.76, 0.12);
            addBox(hull, 0.14, 0.10, 0.06, new T.MeshStandardMaterial({ color: 0x8a1f18, roughness: 0.5 }), s * 1.05, 1.50, -2.81);
            for (const bz of [-1.30, 0.0, 1.30]) {
              addBox(hull, 0.34, 0.26, 0.40, oliveDk, s * 1.06, 0.60, bz);
              for (const dz of [-0.32, 0.32]) {
                wh.push(addDetailedWheel(hull, 0.29, 0.40, rubber, oliveDk, oliveDk, s * 1.26, 0.37, bz + dz, s));
                addBox(hull, 0.07, 0.09, 0.40, oliveDk, s * 1.52, 0.49, bz + dz / 2, dz > 0 ? 0.62 : -0.62);
              }
              // outer bogie bracket with volute spring housing
              addBox(hull, 0.09, 0.30, 0.20, oliveDk, s * 1.52, 0.62, bz);
              addCyl(hull, 0.07, 0.07, 0.12, dark, s * 1.54, 0.64, bz, 0, PI / 2, 10);
              const rr = mk(new T.CylinderGeometry(0.08, 0.08, 0.42, 12).rotateZ(PI / 2), dark, s * 1.26, 0.80, bz);
              rr.userData.r = 0.08; hull.add(rr); wh.push(rr);
            }
            const spk = makeSprocket(0.33, 0.56, oliveDk, dark, 14); spk.position.set(s * 1.26, 0.58, 2.36); hull.add(spk); wh.push(spk);
            wh.push(addDetailedWheel(hull, 0.29, 0.40, oliveDk, oliveDk, dark, s * 1.26, 0.58, -2.38, s));
          }

          addBox(hull, 1.82, 0.04, 0.48, dark, 0, 1.42, -2.92);
          const gy = (z) => 1.76 - (z - 1.26) * 0.65, tilt = 0.576;
          // bow MG ball, spare links and lifting eyes on the glacis
          hull.add(mk(new T.SphereGeometry(0.17, 18, 12), oliveCast, -0.66, gy(1.90), 1.90));
          addCyl(hull, 0.028, 0.028, 0.40, gunMat, -0.66, gy(1.90) + 0.04, 2.17, PI / 2, 0, 8);
          for (const x of [-1.05, 1.05]) hull.add(mk(new T.TorusGeometry(0.07, 0.022, 8, 16), dark, x, gy(1.40) + 0.06, 1.40));
          // engine deck doors and louvres
          for (const x of [-0.44, 0.44]) {
            addBox(hull, 0.82, 0.03, 1.00, oliveDk, x, 1.775, -1.70);
            for (let i = 0; i < 8; i++) addBox(hull, 0.70, 0.02, 0.05, dark, x, 1.80, -2.10 + i * 0.115);
          }
          for (const x of [-0.62, 0.62]) addBox(hull, 0.56, 0.06, 0.50, olive, x, gy(1.45) + 0.03, 1.45, tilt);
          for (let i = 0; i < 5; i++) addBox(hull, 1.50, 0.045, 0.04, dark, 0, 0.62 + i * 0.09, -2.52);
          addCyl(hull, 0.19, 0.19, 1.20, leather, 0, 1.95, -2.34, 0, PI / 2, 12);
          for (const x of [-0.38, 0.38]) addCyl(hull, 0.198, 0.198, 0.05, dark, x, 1.95, -2.34, 0, PI / 2, 12);
          const lc = document.createElement('canvas'); lc.width = 512; lc.height = 64;
          const l2 = lc.getContext('2d'); l2.fillStyle = '#d6d3c4'; l2.font = 'bold 44px Arial'; l2.textBaseline = 'middle';
          l2.fillText('M4A3E8', 8, 34); l2.fillText('1944', 392, 34);
          const lm = new T.MeshStandardMaterial({ map: new T.CanvasTexture(lc), transparent: true, depthWrite: false });
          const noseText = mk(new T.PlaneGeometry(1.70, 0.22, 48, 8), lm, 0, 0.96, 2.752); hull.add(noseText);
          const nose = mk(new T.PlaneGeometry(0.40, 0.40, 16, 16), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), 0, 0.86, 2.754);
          // white Allied stars
          const sc = document.createElement('canvas'); sc.width = sc.height = 128;
          const s2 = sc.getContext('2d'); s2.fillStyle = '#d6d3c4'; s2.beginPath();
          for (let i = 0; i < 10; i++) { const q = i * PI / 5, r = i % 2 ? 23 : 60; s2.lineTo(64 + Math.sin(q) * r, 64 - Math.cos(q) * r); }
          s2.fill();
          const starMat = new T.MeshStandardMaterial({ map: new T.CanvasTexture(sc), transparent: true, roughness: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          nose.material.map = starMat.map; hull.add(nose);
          const star = mk(new T.PlaneGeometry(0.46, 0.46, 12, 12), starMat, 0.05, gy(1.60) + 0.04, 1.60);
          star.rotation.x = tilt - PI / 2; hull.add(star);

          const tu = new T.Group();
          tu.position.set(0, 1.76, 0.06);
          hull.add(tu);
          // cast T23 turret lofted from rounded sections: [height, half width, front, rear]
          const lv = [[0.02, 0.80, 0.84, 1.05], [0.18, 0.99, 0.99, 1.48], [0.40, 0.96, 0.97, 1.56], [0.84, 0.78, 0.80, 1.46], [0.92, 0.64, 0.64, 1.30]];
          const surf = (q, a, f, r) => { const n = Math.sin(q), c = Math.cos(q); return [a * Math.sign(n) * Math.pow(Math.abs(n), 0.55), (c > 0 ? f : r) * Math.sign(c) * Math.pow(Math.abs(c), c > 0 ? 0.35 : 0.55)]; };
          const N = 48, pos = [], uv = [], idx = [];
          lv.forEach(([y, a, f, r]) => { for (let i = 0; i <= N; i++) { const [x, z] = surf(i / N * PI * 2, a, f, r); pos.push(x, y, z); uv.push(i / N * 4, y); } });
          for (let l = 0; l < lv.length - 1; l++) for (let i = 0; i < N; i++) { const c = l * (N + 1) + i, d = c + N + 1; idx.push(c, c + 1, d + 1, c, d + 1, d); }
          const top = pos.length / 3; pos.push(0, 0.94, -0.2); uv.push(0, 1);
          for (let i = 0; i < N; i++) idx.push((lv.length - 1) * (N + 1) + i, (lv.length - 1) * (N + 1) + i + 1, top);
          const tg = new T.BufferGeometry();
          tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          tg.setIndex(idx); tg.computeVertexNormals();
          const tuBody = mk(tg, oliveCast); tuBody.material.side = T.DoubleSide;
          tuBody.userData.isTurret = true; tu.add(tuBody); armorMeshes.push(tuBody);
          const turretStars = [];
          for (const s of [-1, 1]) { const m = mk(new T.PlaneGeometry(0.42, 0.42, 16, 16), starMat, s * 1.085, 0.45, -0.15); m.rotation.y = s * PI / 2; tu.add(m); turretStars.push([m, s]); }

          // vision cupola (right), loader's hatch, vent and pintle .50 cal
          addCyl(tu, 0.33, 0.36, 0.20, oliveCast, -0.34, 0.96, -0.34, 0, 0, 20);
          for (let i = 0; i < 6; i++) { const q = i * PI / 3; addBox(tu, 0.13, 0.07, 0.03, opticMat, -0.34 + Math.sin(q) * 0.345, 0.98, -0.34 + Math.cos(q) * 0.345, 0, q, 0); }
          addCyl(tu, 0.27, 0.27, 0.05, oliveDk, -0.34, 1.085, -0.34, 0, 0, 20);
          addCyl(tu, 0.24, 0.24, 0.05, oliveDk, 0.40, 0.89, -0.20, 0, 0, 20);
          addCyl(tu, 0.14, 0.18, 0.10, oliveCast, 0.05, 0.90, -0.78, 0, 0, 18);
          addCyl(tu, 0.032, 0.045, 0.42, dark, 0.02, 1.07, -1.14, 0, 0, 8);
          addBox(tu, 0.11, 0.13, 0.50, gunMat, 0.02, 1.32, -1.10);
          addCyl(tu, 0.040, 0.040, 0.42, gunMat, 0.02, 1.33, -0.65, PI / 2, 0, 10);
          addCyl(tu, 0.018, 0.018, 0.46, gunMat, 0.02, 1.33, -0.22, PI / 2, 0, 8);
          addBox(tu, 0.15, 0.17, 0.22, oliveDk, 0.17, 1.28, -1.08);
          addAnchoredAntenna(tu, antennas, -0.46, 0.88, -0.92, steel, dark, 2.2);

          const gun = new T.Group();
          gun.position.set(0, 0.48, 0.88);
          tu.add(gun);
          // rounded cast mantlet with a thick collar around the barrel root
          const mantlet = mk(new T.CylinderGeometry(0.31, 0.31, 0.78, 28), oliveCast, 0, 0, 0.02);
          mantlet.rotation.z = PI / 2; mantlet.scale.z = 0.75; gun.add(mantlet);
          for (const x of [-0.39, 0.39]) { const c = mk(new T.SphereGeometry(0.31, 24, 16), oliveCast, x, 0, 0.02); c.scale.set(0.35, 1, 0.75); gun.add(c); }
          mantlet.userData.isTurret = true; armorMeshes.push(mantlet);
          addCyl(gun, 0.23, 0.27, 0.16, oliveCast, 0, 0, 0.28, PI / 2, 0, 24);
          addCyl(gun, 0.028, 0.028, 0.10, dark, 0.30, 0.04, 0.27, PI / 2, 0, 8);
          addCyl(gun, 0.17, 0.25, 0.42, oliveCast, 0, 0, 0.42, PI / 2, 0, 20);
          const breechMesh = addBox(gun, 0.46, 0.35, 0.84, breechMat, 0, 0, -0.50);
          const barrel = new T.Group();
          gun.add(barrel);
          addCyl(barrel, 0.088, 0.112, 4.18, olive, 0, 0, 2.38, PI / 2, 0, 16);
          addCyl(barrel, 0.10, 0.10, 0.44, oliveDk, 0, 0, 4.56, PI / 2, 0, 14);
          for (const z of [4.45, 4.69]) addCyl(barrel, 0.14, 0.14, 0.10, oliveDk, 0, 0, z, PI / 2, 0, 18);
          addCyl(barrel, 0.06, 0.06, 0.02, soot, 0, 0, 4.79, PI / 2, 0, 12);
          const mz = new T.Object3D(); mz.position.z = 4.82; barrel.add(mz);
          const brokenBarrel = makeBrokenBarrel(barrel, 0.105, 4.46, olive, soot);

          // turret grab rails, stowed tarp and spare track blocks
          for (const s of [-1, 1]) {
            addCyl(tu, 0.016, 0.016, 0.95, dark, s * 0.91, 0.62, -0.62, PI / 2, 0, 8);
            for (const z of [-1.05, -0.62, -0.19]) addBox(tu, 0.09, 0.025, 0.025, dark, s * 0.885, 0.62, z);
          }
          for (let i = 0; i < 4; i++) addBox(tu, 0.06, 0.24, 0.17, wornSteel, -0.99, 0.34, -0.95 + i * 0.21);
          addCyl(tu, 0.15, 0.15, 1.20, canvas, 0, 0.45, -1.70, 0, PI / 2, 12);
          for (const x of [-0.38, 0.38]) addCyl(tu, 0.158, 0.158, 0.05, leather, x, 0.45, -1.70, 0, PI / 2, 12);
          // bolted transmission flange, weld seams and periscopes
          for (let i = -7; i <= 7; i++) addCyl(hull, 0.028, 0.028, 0.04, oliveDk, i * 0.135, 1.14, 2.45, 1.15, 0, 8);
          for (const x of [-0.37, 0.37]) addBox(hull, 0.025, 0.025, 0.66, oliveDk, x, 0.82, 2.38, 0, 0);
          for (const s of [-1, 1]) {
            addBox(hull, 0.03, 0.03, 3.70, oliveDk, s * 1.255, 1.55, -0.65);
            addBox(hull, 0.16, 0.08, 0.12, dark, s * 0.62, 1.82, 1.12);
          }

          const mkr = [
            makeCrewFigure(tu, -0.34, 0.94, -0.34, { seated: true, scale: 0.78 }),
            makeCrewFigure(tu, -0.42, 0.72, 0.28, { seated: true, scale: 0.76 }),
            makeCrewFigure(hull, -0.56, 1.42, 1.06, { seated: true, scale: 0.74 }),
            makeCrewFigure(tu, 0.38, 0.72, 0.18, { seated: true, scale: 0.76 }),
            makeCrewFigure(hull, 0.56, 1.42, 1.06, { seated: true, scale: 0.74 }),
          ];
          const { eng, rack } = addModulesXray(hull, [0, 1.18, -1.85], [0, 0.92, 0.12]);
          const ammoRacks = [
            addAmmoRackBox(hull, [-0.58, 0.84, 0.10], { rows: 2, cols: 4, shellR: 0.042, shellLen: 0.44, horiz: true, name: 'Left Wet-Stowage Floor Rack' }),
            addAmmoRackBox(hull, [0.58, 0.84, 0.10], { rows: 2, cols: 4, shellR: 0.042, shellLen: 0.44, horiz: true, name: 'Right Wet-Stowage Floor Rack' }),
            addAmmoRackBox(tu, [0.0, 0.46, -0.92], { rows: 1, cols: 4, shellR: 0.040, shellLen: 0.40, horiz: true, name: 'Turret Bustle Ready Rack' }),
          ];
          // more fittings
          // travel lock folded flat on the glacis
          for (const x of [-0.11, 0.11]) addBox(hull, 0.05, 0.05, 0.40, dark, x, gy(2.10) + 0.06, 2.10, tilt, x > 0 ? -0.40 : 0.40);
          addBox(hull, 0.14, 0.08, 0.09, dark, 0, gy(1.93) + 0.07, 1.93, tilt);
          for (let i = 0; i < 32; i++) { const q = i * PI / 16; addCyl(hull, 0.022, 0.022, 0.035, dark, Math.sin(q) * 0.99, 1.775, 0.06 + Math.cos(q) * 0.99, 0, 0, 6); }
          for (const s of [-1, 1]) {
            for (let z = -2.4; z <= 2.4; z += 0.3) addCyl(hull, 0.018, 0.018, 0.03, dark, s * 1.54, 1.065, z, 0, 0, 6);
            for (const z of [-2.0, -0.6, 0.8]) addCyl(hull, 0.075, 0.075, 0.035, oliveDk, s * 0.98, 1.775, z, 0, 0, 12);
            addBox(hull, 0.20, 0.14, 0.04, dark, s * 1.05, 1.50, -2.79);
            hull.add(mk(new T.TorusGeometry(0.08, 0.024, 8, 14), dark, s * 0.62, 0.66, -2.53));
            addCyl(hull, 0.09, 0.09, 0.36, soot, s * 0.30, 0.56, -2.56, PI / 2, 0, 12);
            for (const x of [0.38, 0.86]) addBox(hull, 0.10, 0.035, 0.07, dark, s * x, 1.83, 1.22);
          }
          // shovel and axe strapped across the rear plate
          for (const [y, len] of [[1.32, 1.30], [1.18, 0.95]]) {
            addCyl(hull, 0.025, 0.025, len, wood, 0, y, -2.82, 0, PI / 2, 8);
            addBox(hull, 0.20, 0.11, 0.03, steel, len / 2, y, -2.82);
            for (const x of [-0.30, 0.30]) addBox(hull, 0.04, 0.09, 0.05, leather, x, y, -2.82);
          }
          // side stars and the commander in his hatch
          const sideStars = [-1, 1].map((x) => { const m = mk(new T.PlaneGeometry(0.50, 0.50, 6, 6), starMat, x * 1.29, 1.46, 0.45); m.rotation.y = x * PI / 2; hull.add(m); return [m, x]; });
          // wrap every marking onto the armour beneath it
          root.updateMatrixWorld(true);
          const ray = new T.Raycaster(), v = new T.Vector3();
          const stick = (decal, target, dir) => {
            const at = decal.geometry.attributes.position;
            for (let i = 0; i < at.count; i++) {
              decal.localToWorld(v.fromBufferAttribute(at, i));
              ray.set(v.clone().addScaledVector(dir, -0.6), dir);
              const hit = ray.intersectObject(target, false)[0];
              if (hit) { decal.worldToLocal(v.copy(hit.point).addScaledVector(dir, -0.006)); at.setXYZ(i, v.x, v.y, v.z); }
            }
            at.needsUpdate = true; decal.geometry.computeVertexNormals();
          };
          stick(star, hullBody, new T.Vector3(0, -Math.cos(tilt), -Math.sin(tilt)));
          for (const d of [noseText, nose]) stick(d, trans, new T.Vector3(0, 0, -1));
          for (const [d, x] of sideStars) stick(d, hullBody, new T.Vector3(-x, 0, 0));
          for (const [d, s] of turretStars) stick(d, tuBody, new T.Vector3(-s, 0, 0));

          return finalizeRig({ root, hull, tu, gun, barrel, brokenBarrel, breechMesh, mz, wh, tx, mkr, eng, rack, ammoRacks, antennas, armorMeshes });
        }

        function buildViewer(i) {
          const r = ViewerKit.build(i), { root, hull, tu, gun, wh, tx } = r;
          const { dark, soot, breechMat } = makeSharedMats();
          root.updateMatrixWorld(true);
          // cleats: one instanced mesh per track, driven by the game's track code
          for (const q of tx) {
            const first = q.cleats[0].m, par = first.parent, im = new T.InstancedMesh(first.geometry, first.material, q.cleats.length);
            const lp = q.loop, g = first.geometry.clone(), cy = lp.yc, cz = (lp.zfC + lp.zrC) / 2;
            g.boundingSphere = new T.Sphere(new T.Vector3(0, cy, cz), Math.hypot(lp.zfC - lp.zrC, 2 * lp.r) / 2 + 1);
            if (!lp.pts) { g.boundingSphere.center.x = first.position.x; im.geometry = g; } else im.frustumCulled = false;
            par.add(im); q.cim = im; q.broken = false; q.loop.ext = ViewerKit.loopPose;
            for (const c of q.cleats) par.remove(c.m);
            syncCleats(q);
          }
          // rims, hubs and bolts sit inside the tyre's outline, so their shadows are never visible
          for (const w of wh) if (w.isMesh) for (const c of w.children) c.traverse(o => { o.castShadow = false; });
          const barrel = new T.Group(), bx = new T.Box3(), inv = new T.Matrix4().copy(gun.matrixWorld).invert(); let end = 0, paint = dark;
          for (const o of [...gun.children]) {
            if (!o.isMesh) continue;
            bx.setFromObject(o).applyMatrix4(inv);
            if (bx.max.z > 0.7) { barrel.add(o); if (bx.max.z > end) end = bx.max.z; paint = o.material; }
          }
          gun.add(barrel);
          const mz = new T.Object3D(); mz.position.z = end + 0.05; barrel.add(mz);
          const brokenBarrel = makeBrokenBarrel(barrel, 0.1, end * 0.92, paint, soot);
          const breechMesh = addBox(gun, 0.36, 0.34, 0.7, breechMat, 0, 0, -0.45);
          const mkr = [[tu, .3, .5, -.3], [tu, .4, .3, .25], [hull, -.5, 1.1, 1.3], [tu, -.38, .3, .15], [hull, .5, 1.1, 1.3]]
            .map(([p, x, y, z]) => makeCrewFigure(p, x, y, z, { seated: true, scale: 0.7 }));
          const { eng, rack } = addModulesXray(hull, [0, 1.05, -1.8], [0, 0.85, 0.1]);
          const ammoRacks = [-0.5, 0.5].map(x => addAmmoRackBox(hull, [x, 0.8, 0.1], { rows: 2, cols: 4, shellR: 0.04, shellLen: 0.4, horiz: true, name: 'Floor Rack' }));
          return finalizeRig({ root, hull, tu, gun, barrel, brokenBarrel, breechMesh, mz, wh, tx, mkr, eng, rack, ammoRacks, antennas: [], armorMeshes: [] });
        }

        // Ammo stowage per tank (approximate real layout). [turret?, x, y, z, rows, cols, name]
        const LR = (x, y, z, rows, cols, n) => [[0, -x, y, z, rows, cols, 'Left ' + n], [0, x, y, z, rows, cols, 'Right ' + n]];
        const STOW = [
          [...LR(0.80, 1.00, -0.20, 2, 3, 'sponson rack'), [1, 0, 0.36, -0.96, 1, 5, 'Bustle ready rack']], // Hellcat
          [...LR(0.90, 1.28, -0.10, 2, 3, 'sponson bin'), [0, 0, 0.70, 0.10, 2, 5, 'Floor bin']], // Pz IV
          [[1, 0, 0.36, -0.96, 2, 4, 'Bustle shells'], ...LR(0.84, 1.05, 0.15, 2, 2, 'hull side rack'), [0, 0, 0.70, 0.05, 1, 7, 'Floor charges']], // IS-2
          [...LR(0.56, 0.80, 0.10, 2, 4, 'wet stowage'), [0, 0, 0.80, -0.55, 2, 3, 'Ready box']], // M4A3E8
          [...LR(1.10, 1.32, 0.45, 2, 3, 'front sponson bin'), ...LR(1.10, 1.32, -0.55, 2, 3, 'rear sponson bin'), [0, 0, 0.68, 0.20, 1, 6, 'Floor bin']], // Tiger I
          [...LR(1.05, 1.34, 0.20, 3, 3, 'sponson rack'), ...LR(1.05, 1.34, -0.65, 3, 2, 'rear sponson rack'), [0, 0.55, 0.85, 1.25, 2, 2, 'Bow rack']], // Panther G
          [[1, 0, 0.34, -0.72, 2, 5, 'Bustle rack'], ...LR(0.36, 0.68, 0.30, 2, 4, 'floor boxes'), [0, 0.90, 1.20, 0.45, 2, 2, 'Side rack']], // T-34/85
          [...LR(0.42, 0.70, 0.30, 2, 4, 'floor bins'), [1, 0, 0.36, -0.75, 2, 4, 'Bustle rack']], // KV-1
          [...LR(0.55, 0.70, 0.30, 2, 4, 'floor bin'), [1, 0.45, 0.20, -0.20, 2, 2, 'Ready rack']], // M26
          [...LR(0.42, 0.68, 0.10, 2, 4, 'wet stowage')], // M24
          [...LR(0.52, 1.20, 0.05, 3, 2, 'hull side bin'), [0, -0.45, 0.80, 1.30, 2, 3, 'Bow bin'], [1, 0, 0.30, -0.65, 1, 4, 'Turret ready rack']], // Cromwell IV
          [...LR(0.72, 1.10, 0.35, 3, 2, 'pannier rack'), ...LR(0.72, 1.10, -0.55, 3, 2, 'rear pannier rack'), [1, 0, 0.30, -0.70, 1, 4, 'Turret ready rack']], // Churchill VII
        ];
        function createTank(variantIndex) {
          const r = rawTank(variantIndex);
          for (const g of r.ammoRacks) g.parent.remove(g);
          r.rack.parent.remove(r.rack);
          r.ammoRacks = STOW[variantIndex].map(([tur, x, y, z, rows, cols, name]) => addAmmoRackBox(tur ? r.tu : r.hull, [x, y, z], { rows, cols, shellR: 0.045, shellLen: 0.44, horiz: true, name }));
          for (const g of r.ammoRacks) g.updateMatrixWorld = function (f) { if (this.visible) T.Group.prototype.updateMatrixWorld.call(this, f); };
          r.rack = r.ammoRacks[0].children[0];
          return r;
        }

        function rawTank(variantIndex) {
          if (variantIndex >= 4) return buildViewer(variantIndex - 4);
          if (variantIndex === 0) return buildM18();
          if (variantIndex === 1) return buildPzIV();
          if (variantIndex === 2) return buildIS2();
          return buildM4A3E8();
        }

        function buildForSteelSky(variantIndex, teamColor) {
          const rig = createTank(variantIndex);
          if (typeof teamColor === 'number') {
            const tint = new T.Color(teamColor), lit = tint.clone().multiplyScalar(1 / Math.max(0.01, tint.r * 0.2126 + tint.g * 0.7152 + tint.b * 0.0722));
            rig.root.traverse((o) => {
              if (!o.isMesh || o.userData.mk) return;
              const m = o.material; if (m && m.color) m.color.lerp(m.map && m.color.getHex() === 0xffffff ? lit : tint, 0.16);
            });
          }
          return rig;
        }

        return {
          createTank,
          buildForSteelSky,
          updateTracks,
          updateTracksDiff,
          addHitMark,
          clearHitMarks,
          setTrackBroken,
          setTurretBlown,
          setEngineWounded,
          setBarrelDamaged,
          setBreechDamaged,
          setRingJammed,
          evalStadiumLoop,
        };
      })();
