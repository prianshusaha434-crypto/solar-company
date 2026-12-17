import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "estimate.py");

export function calculateEstimate(input) {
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
