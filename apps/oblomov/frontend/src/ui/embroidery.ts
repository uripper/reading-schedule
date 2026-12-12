/** The selected habit's woven medallion. All measurements use the 1400 by 840 canvas. */
export interface Plant {
    s: number;
    color: string;
    done: boolean;
}
const pi = Math.PI;
const tau = pi * 2;
function stroke(
    c: CanvasRenderingContext2D,
    [x, y, endX, endY, col, w]: [
        number,
        number,
        number,
        number,
        string,
        number,
    ],
) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(endX, endY);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
}
function dot(
    c: CanvasRenderingContext2D,
    [x, y, r, col]: [number, number, number, string],
) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
}
function petal(
    c: CanvasRenderingContext2D,
    [len, b, col, vein]: [number, number, string, string],
) {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.38, -b, len * 0.76, -b * 0.85, len, 0);
    c.bezierCurveTo(len * 0.76, b * 0.85, len * 0.38, b, 0, 0);
    c.fillStyle = col;
    c.fill();
    if (len > 15) {
        c.strokeStyle = vein;
        c.lineWidth = 0.7;
        c.stroke();
        stroke(c, [0, 0, len * 0.87, 0, vein, 0.8]);
        if (len > 30) {
            for (let i = 1; i <= 8; i++) {
                const x = (len * i) / 11;
                const w = Math.sin((pi * i) / 11) * b * 0.53;
                for (const sign of [-1, 1]) {
                    stroke(c, [x, 0, x + len * 0.12, sign * w, vein, 0.55]);
                }
            }
        }
    }
}
function flower(c: CanvasRenderingContext2D, h: Plant, r: number) {
    const n = 5 + (h.s % 5);
    c.save();
    c.rotate((h.s % 10) * 0.17);
    for (let j = 0; j < n; j++) {
        c.rotate(tau / n);
        petal(c, [r, (r * 2.35) / n, h.color, "#ffdfaa"]);
    }
    if (r > 28) {
        for (let j = 0; j < n; j++) {
            c.rotate(tau / n);
            c.save();
            c.rotate(pi / n);
            petal(c, [r * 0.63, (r * 1.3) / n, "#813c54", "#ffd193"]);
            c.restore();
            dot(c, [r * 0.77, 0, r * 0.028, "#ffe6bb"]);
        }
    }
    dot(c, [0, 0, r * 0.29, "#24192e"]);
    dot(c, [0, 0, r * 0.2, "#ffd394"]);
    dot(c, [0, 0, r * 0.098, "#63354d"]);
    if (r > 25) {
        for (let j = 0; j < 14; j++) {
            c.rotate(tau / 14);
            dot(c, [r * 0.25, 0, r * 0.021, "#ffd394"]);
        }
    }
    c.restore();
}
export function draw(
    c: CanvasRenderingContext2D,
    h: Plant,
    { peers, dates, level }: { peers: Plant[]; dates: number[]; level: number },
) {
    function fabric() {
        let seed = h.s;
        const rand = () =>
            (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const bg = c.createRadialGradient(700, 410, 30, 700, 410, 780);
        bg.addColorStop(0, "#402338");
        bg.addColorStop(0.55, "#29182e");
        bg.addColorStop(1, "#100f20");
        c.fillStyle = bg;
        c.fillRect(0, 0, 1400, 840);
        for (let i = -840; i < 1500; i += 5) {
            stroke(c, [i, 0, i + 840, 840, "#efd29110", 1.3]);
            stroke(c, [i + 840, 0, i, 840, "#0f011963", 1.6]);
        }
        for (let i = 0; i < 9000; i++) {
            c.fillStyle = i % 2 ? "#ffce8e32" : "#14091e66";
            c.fillRect(rand() * 1400, rand() * 840, 1 + rand() * 2, 1.3);
        }
        c.save();
        c.translate(700, 420);
    }
    c.lineCap = "round";
    const gold = "#e8b678";
    const leaf = "#af8474";
    const mint = "#96c5b2";
    const muted = "#725674";
    const deep = "#28172a";
    function cord(path: () => void, col: string, w: number) {
        c.beginPath();
        path();
        c.setLineDash([]);
        c.strokeStyle = deep;
        c.lineWidth = w + 3;
        c.stroke();
        c.strokeStyle = col;
        c.lineWidth = w;
        c.stroke();
        c.setLineDash([1.6, 3.8]);
        c.strokeStyle = "#ffe1ab";
        c.lineWidth = w * 0.33;
        c.stroke();
        c.setLineDash([]);
    }
    function ring(r: number, col: string, w: number) {
        cord(() => c.arc(0, 0, r, 0, tau), col, w);
    }
    function leaves(len: number) {
        for (const j of [-1, 1]) {
            c.save();
            c.translate(len * 0.42, -len * 0.075);
            c.rotate(j * 0.69);
            petal(c, [
                len * 0.51,
                len * 0.145,
                j > 0 ? mint : muted,
                "#efc996",
            ]);
            c.restore();
        }
    }
    function twig(len: number, depth: number, plant: Plant) {
        cord(
            () => {
                c.moveTo(0, 0);
                c.quadraticCurveTo(len * 0.42, -len * 0.16, len, 0);
            },
            depth > 1 ? gold : leaf,
            depth + 1,
        );
        leaves(len);
        c.translate(len, 0);
        if (depth === 0) {
            flower(c, plant, len * 0.63);
            return;
        }
        for (const j of [-1, 1]) {
            c.save();
            c.rotate(j * (0.5 + (h.s % 13) * 0.019) + 0.13);
            twig(len * 0.65, depth - 1, plant);
            c.restore();
        }
    }
    function branch(side: number, vert: number, plant: Plant) {
        c.save();
        c.scale(side, vert);

        for (let j = 0; j < 3; j++) {
            cord(
                () => {
                    c.moveTo(0, 156 + j * 15);
                    c.bezierCurveTo(
                        345,
                        485 - j * 32,
                        540,
                        30 + j * 45,
                        800,
                        235 - j * 40,
                    );
                },
                [muted, gold, plant.color][j] ?? gold,
                j === 0 ? 9 : 3,
            );
        }
        for (let x = 232; x < 790; x += 136) {
            c.save();
            c.translate(x, 240 + 68 * Math.sin(x * 0.009));
            c.rotate(0.92 + (x % 3) * 0.24);
            twig(64, 2, plant);
            c.restore();
        }
        c.translate(212, 35);
        c.rotate(0.61);
        twig(127, 2, plant);
        c.restore();
    }
    function threadColor(j: number, peer: Plant | undefined) {
        const fallback = j > 0 ? gold : mint;
        return j === 0 ? h.color : (peer?.color ?? fallback);
    }
    function threads() {
        for (let j = -2; j <= 2; j++) {
            const peer = peers[Math.abs(j) - 1];
            const col = threadColor(j, peer);
            cord(
                () => {
                    for (let x = -720; x <= 720; x += 3) {
                        c.lineTo(
                            x,
                            Math.sin(x * 0.014 + j * 1.27) * (69 + 8 * j),
                        );
                    }
                },
                col,
                peer?.done ? 10 : 5,
            );
        }
    }
    function buds() {
        for (const side of [-1, 1]) {
            c.save();
            c.scale(side, 1);
            for (let i = 0; i < Math.min(3, dates.length); i++) {
                c.save();
                c.translate(290 + i * 190, 0);
                ring(44, leaf, 2);
                flower(c, peers[i % 2] ?? h, 37);
                c.restore();
            }
            c.restore();
        }
    }
    function center() {
        dot(c, [0, 0, 219, "#211429"]);
        ring(218, gold, 4);
        ring(210, muted, 4);
        ring(162, leaf, 3);
        const n = 8 + (h.s % 5);
        for (let j = 0; j < n * 2; j++) {
            c.rotate(tau / (n * 2));
            c.save();
            c.translate(166, 0);
            petal(c, [39, 13, j % 2 ? h.color : mint, "#ffd9a0"]);
            c.restore();
            dot(c, [153, 0, 3, gold]);
        }
        for (let j = 0; j < n; j++) {
            c.rotate(tau / n);
            c.save();
            c.translate(34, 0);
            petal(c, [111, 29, "#70415d", gold]);
            c.restore();
        }
        flower(c, h, h.done ? 139 : 111);
    }
    fabric();
    if (dates.length) {
        branch(1, 1, peers[0] ?? h);
        branch(-1, 1, peers[0] ?? h);
        branch(1, -1, peers[1] ?? h);
        branch(-1, -1, peers[1] ?? h);
    }
    threads();
    buds();
    center();
    for (let j = 0; j < Math.min(36, level * 2); j++) {
        c.save();
        c.rotate(j * 2.4);
        c.translate(230, 0);
        flower(c, h, 14);
        c.restore();
    }
    for (const d of dates) {
        c.save();
        c.rotate(-pi / 2 + ((d + 27) * tau) / 28);
        dot(c, [203, 0, 2.4, gold]);
        c.restore();
    }
    c.restore();
}
