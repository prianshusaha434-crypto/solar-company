import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "estimate.py");

export function calculateEstimate(input) {
  return calculateWithPython(input).catch(() => calculateInJavaScript(input));
}

function calculateWithPython(input) {
  return new Promise((resolve, reject) => {
    const python = process.env.PYTHON_BIN || (process.platform === "win32" ? "python" : "python3");
    const child = spawn(python, [scriptPath], { stdio: ["pipe", "pipe", "pipe"], shell: false });
    let output = "";
    let errorOutput = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Python estimate process timed out."));
    }, 10_000);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { errorOutput += chunk; });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`Could not start Python (${python}).`, { cause: error }));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        return reject(new Error(`Python estimate failed (${code}): ${errorOutput.slice(0, 1000)}`));
      }
      try {
        resolve(JSON.parse(output));
      } catch (error) {
        reject(new Error("Python estimate returned invalid JSON.", { cause: error }));
      }
    });
    child.stdin.end(JSON.stringify(input));
  });
}

function calculateInJavaScript(input) {
  const tariffs = {
    Residential: 8,
    Commercial: 9,
    Industrial: 8.5
  };
  const systemCosts = {
    "On-Grid Solar": 55_000,
    "Not Sure / Need Guidance": 55_000,
    "Off-Grid Solar": 68_000,
    "Hybrid Solar": 75_000
  };
  const bill = Number(input.monthlyBill);
  const area = Number(input.roofArea);
  const tariff = tariffs[input.propertyType];
  const rawCapacity = Math.min(bill / (tariff * 120), area / 90);
  const capacity = Math.max(1, Math.round(rawCapacity * 2) / 2);
  const totalCost = Math.round(capacity * systemCosts[input.systemType]);
  const monthlyGeneration = Math.round(capacity * 120);
  const monthlySavings = Math.min(bill, Math.round(monthlyGeneration * tariff * 0.85));
  const annualSavings = monthlySavings * 12;
  const payback = annualSavings ? Math.round((totalCost / annualSavings) * 10) / 10 : 0;
  const panels = Math.round(totalCost * 0.54);
  const inverter = Math.round(totalCost * 0.18);
  const structure = Math.round(totalCost * 0.10);
  const electrical = Math.round(totalCost * 0.08);
  const installation = Math.round(totalCost * 0.07);

  return {
    capacityKw: capacity,
    totalCost,
    monthlyGenerationKwh: monthlyGeneration,
    monthlySavings,
    annualSavings,
    paybackYears: payback,
    remainingMonthlyBill: Math.max(0, Math.round(bill - monthlySavings)),
    costBreakdown: {
      "Solar panels": panels,
      "Inverter / system unit": inverter,
      "Mounting structure": structure,
      "Electrical and safety components": electrical,
      "Installation and commissioning": installation,
      "Other applicable charges": totalCost - panels - inverter - structure - electrical - installation
    },
    illustrativeOnly: true
  };
}
