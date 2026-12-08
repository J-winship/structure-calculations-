import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "index.html");
const snapPath = path.join(root, "tests", "snapshots", "calculate.json");

function loadCalc(){
  const html = fs.readFileSync(htmlPath, "utf8");
  const m = html.match(/\/\*CALC_START\*\/([\s\S]*?)\/\*CALC_END\*\//);
  if(!m) throw new Error("CALC_START/CALC_END block missing from index.html");
  return new Function(m[1] + "\nreturn { calculate, DEFAULTS };")();
}

function stabilize(v){
  if(typeof v === "number"){
    if(!Number.isFinite(v)) return String(v);
    const r = Math.round(v * 1e8) / 1e8;
    return r === 0 ? 0 : r;
  }
  if(v instanceof Map) return stabilize([...v.entries()]);
  if(Array.isArray(v)) return v.map(stabilize);
  if(v && typeof v === "object"){
    const o = {};
    for(const k of Object.keys(v).sort()){
      if(k === "pats" || k === "fillerOpt" || k === "patterns" || k === "jobDate") continue;
      o[k] = stabilize(v[k]);
    }
    return o;
  }
  return v;
}

function project(r){
  const panels = r.panels || {};
  const faces = (panels.faces || []).map(f => ({
    id: f.id, name: f.name, width: f.width, qty: f.qty, nFull: f.nFull,
    fillers: f.fillers, fullRows: f.fullRows, leftoverH: f.leftoverH, group: f.group
  }));
  const ply = r.plyBuy || {};
  return stabilize({
    yards: {
      floorCuFt: r.floorCuFt, wallCuFt: r.wallCuFt, totalCuFt: r.totalCuFt,
      floorYd: r.floorYd, wallYd: r.wallYd, totalYd: r.totalYd,
      withWaste: r.withWaste, orderYd: r.orderYd, waste: r.waste
    },
    rebar: {
      nL: r.nL, nW: r.nW, barLenL: r.barLenL, barLenW: r.barLenW,
      floorBars: r.floorBars, ties: r.ties, floorSticks: r.floorSticks, floorLf: r.floorLf,
      nV: r.nV, nLwall: r.nLwall, nWwall: r.nWwall, vertLen: r.vertLen, vertSticks: r.vertSticks,
      nH: r.nH, nH_NS: r.nH_NS, nH_EW: r.nH_EW, horizN: r.horizN, horizSticks: r.horizSticks,
      cutNS: r.cutNS, cutEW: r.cutEW, straightNS: r.straightNS, straightEW: r.straightEW,
      totalSticks: r.totalSticks, sepSticks: r.sepSticks, savedSticks: r.savedSticks,
      totalLf: r.totalLf, weight: r.weight, barSize: r.barSize,
      cutLines: r.cutLines, sepLines: r.sepLines, altNote: r.altNote,
      courses: (r.courses || []).map(c => ({ n: c.n, height: c.height, dir: c.dir }))
    },
    floorForms: {
      boardsToBuy: r.boardsToBuy, lumberLf: r.lumberLf, formStock: r.formStock,
      mix: (r.floorForms || {}).mix,
      planLines: (r.floorForms || {}).planLines,
      cutList: (r.floorForms || {}).cutList,
      warnings: (r.floorForms || {}).warnings
    },
    snap: {
      rows: (r.snap || {}).rows, colsL: (r.snap || {}).colsL, colsW: (r.snap || {}).colsW,
      perL: (r.snap || {}).perL, perW: (r.snap || {}).perW,
      total: (r.snap || {}).total, order: (r.snap || {}).order, label: (r.snap || {}).label,
      nRows: (r.snap || {}).nRows, nColsL: (r.snap || {}).nColsL, nColsW: (r.snap || {}).nColsW,
      edge: (r.snap || {}).edge, space: (r.snap || {}).space
    },
    panels: {
      faces, fillerNote: panels.fillerNote, panelW: panels.panelW, panelH: panels.panelH,
      fullRows: panels.fullRows, leftoverH: panels.leftoverH
    },
    plywood: {
      sheets: ply.sheets, fullSheets: ply.fullSheets, ripSheets: ply.ripSheets, stripSheets: ply.stripSheets,
      plyN: r.plyN, plyIn: r.plyIn, plyOut: r.plyOut, buyPlywood: r.buyPlywood,
      plyBuy0: r.plyBuy0 && r.plyBuy0.sheets
    },
    cost: {
      hasCost: r.hasCost, grand: r.grand, cConc: r.cConc, cReb: r.cReb, cBrd: r.cBrd, cPly: r.cPly, cCons: r.cCons,
      cons: r.cons
    },
    geom: {
      outerL: r.outerL, outerW: r.outerW, inL: r.inL, inW: r.inW,
      wallT: r.wallT, wallH: r.wallH, needsSize: r.needsSize, wallsReady: r.wallsReady
    }
  });
}

const { calculate, DEFAULTS } = loadCalc();

function job(over){
  return Object.assign({}, DEFAULTS, over);
}

const CASES = {
  "default-old-job": job({ floorL: 8, floorW: 8, wallL: 6, wallW: 6, wallH: 8, wallT: 6, buyPlywood: "1" }),
  "stored-defaults": job({}),
  "floor-only": job({ floorL: 10, floorW: 12, floorT: 5 }),
  "walls-only": job({ wallL: 8, wallW: 8, wallH: 8, wallT: 6 }),
  "rectangle-and-rebar": job({
    floorL: 12, floorW: 10, wallL: 9, wallW: 7, wallH: 10, wallT: 8,
    space: 16, clear: 2, horizN: 5, vertSpace: 18, waste: 5, barSize: "#5", leg: 24, cover: 2
  }),
  "prices-and-plywood": job({
    floorL: 8, floorW: 8, wallL: 6, wallW: 6, wallH: 8, wallT: 6, buyPlywood: "1",
    pYd: 180, pStick: 14, pBoard: 9, pPly: 42
  }),
  "forced-stock-and-ties": job({
    floorL: 16, floorW: 8, wallL: 14, wallW: 6, wallH: 9, wallT: 8,
    formStockMode: "12", tieEdge: 6, tieSpace: 12, tieSpare: 10, liftH: 4
  }),
  "horizontal-panels": job({
    floorL: 20, floorW: 12, wallL: 18, wallW: 10, wallH: 4, wallT: 6, plyOrient: "horizontal"
  }),
  "overrides": job({
    floorL: 8, floorW: 6, wallL: 6, wallW: 4, wallH: 8, wallT: 6,
    vertOverride: 5, horizCut: 90, formOverlapOverride: 100
  })
};

function currentSnapshots(){
  const out = {};
  for(const [name, input] of Object.entries(CASES)) out[name] = project(calculate(input));
  return out;
}

if(process.env.SNAPSHOT_UPDATE === "1"){
  fs.mkdirSync(path.dirname(snapPath), { recursive: true });
  fs.writeFileSync(snapPath, JSON.stringify(currentSnapshots(), null, 2) + "\n");
}

const saved = fs.existsSync(snapPath) ? JSON.parse(fs.readFileSync(snapPath, "utf8")) : null;

test("calculate snapshots stay identical", () => {
  assert.ok(saved, "missing tests/snapshots/calculate.json — run with SNAPSHOT_UPDATE=1 first");
  const now = currentSnapshots();
  assert.deepEqual(Object.keys(now).sort(), Object.keys(saved).sort());
  for(const name of Object.keys(now)){
    assert.deepEqual(now[name], saved[name], name);
  }
});

test("default old job headline numbers", () => {
  const r = calculate(CASES["default-old-job"]);
  assert.equal(r.orderYd, 5.75);
  assert.equal(r.totalSticks, 35);
  assert.equal(r.snap.order, 144);
  assert.equal(r.plyN, 14);
  assert.equal(r.cons.contact, 432);
  assert.equal(r.boardsToBuy, 4);
});

test("snapshot file covers every case", () => {
  assert.equal(Object.keys(saved || {}).length, Object.keys(CASES).length);
});

test("clockwise pinwheel cuts a 6x6 inside box with a 6.5 in wall", () => {
  const r = calculate(job({ floorL: 8, floorW: 8, wallL: 6, wallW: 6, wallH: 8, wallT: 6.5 }));
  const inside = r.panels.faces.filter(f => f.group === "inside");
  const outside = r.panels.faces.filter(f => f.group === "outside");
  assert.equal(inside.length, 2);
  assert.equal(outside.length, 2);
  for(const f of inside){
    assert.equal(f.qty, 2);
    assert.equal(f.width, 71.25);
    assert.deepEqual(f.pieces.map(p => p.w), [48, 23.25]);
  }
  for(const f of outside){
    assert.equal(f.qty, 2);
    assert.equal(f.width, 85.75);
    assert.deepEqual(f.pieces.map(p => p.w), [6.5, 48, 24, 7.25]);
    assert.equal(f.pieces[0].holes, false);
    assert.equal(f.pieces[3].holes, false);
  }
  assert.equal(r.snap.formL, 72);
  assert.equal(r.snap.order, 144);
});

test("reusable drilled sheets for a 6x6 inside, 6 in wall", () => {
  const r = calculate(job({ floorL: 8, floorW: 8, wallL: 6, wallW: 6, wallH: 8, wallT: 6, buyPlywood: "1" }));
  const inside = r.panels.faces.find(f => f.id === "inL");
  const outside = r.panels.faces.find(f => f.id === "outL");
  assert.deepEqual(inside.pieces.map(p => p.w), [48, 23.25]);
  assert.equal(inside.width, 71.25);
  assert.deepEqual(outside.pieces.map(p => p.w), [6.5, 48, 23, 7.25]);
  assert.equal(outside.width, 84.75);
  assert.equal(outside.pieces[0].holes, false);
  assert.equal(outside.pieces[3].holes, false);
  assert.equal(outside.pieces[1].holes, true);
  assert.deepEqual(r.snap.colsL, [6, 18, 30, 42, 54, 66]);
  assert.equal(r.snap.nRows, 6);
  assert.equal(r.snap.order, 144);
  const wide = calculate(job({ floorL: 8, floorW: 8, wallL: 6, wallW: 6, wallH: 8, wallT: 6, tieHoriz: "16" }));
  assert.deepEqual(wide.snap.colsL, [8, 24, 40, 56]);
  assert.equal(wide.snap.order, 96);
  assert.equal(r.plyN, 14);
  assert.equal(r.plyBuy.fullSheets, 8);
  assert.equal(r.plyBuy.ripSheets, 6);
  assert.deepEqual(r.panels.strips.map(s => [s.w, s.role, s.n]), [[7.25, "lap", 4], [6.5, "butt", 4]]);
});
