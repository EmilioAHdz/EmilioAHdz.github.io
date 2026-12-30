// Runs a page's Python (the <script type="text/python"> block) in a background worker.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

function pythonRunner(packages) {
  const source = document.getElementById("source").textContent;
  const code = `
    import { loadPyodide } from "${PYODIDE}pyodide.mjs";
    let demo;
    self.onmessage = async ({ data }) => {
      try {
        if (!demo) {
          const py = await loadPyodide();
          if (data.packages.length) await py.loadPackage(data.packages);
          py.FS.writeFile("demo.py", data.source);
          py.runPython("import sys, importlib; sys.path.insert(0, '.'); importlib.invalidate_caches()");
          demo = py.pyimport("demo");
        }
        self.postMessage({ ok: demo.run(data.args) });
      } catch (e) { self.postMessage({ error: String(e.message || e) }); }
    };`;
  let worker;
  return (args) => new Promise((resolve, reject) => {
    if (!worker) worker = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })), { type: "module" });
    worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(JSON.parse(data.ok));
    worker.onerror = () => { worker = null; reject(new Error("Python could not be loaded. Check your internet connection and try again.")); };
    worker.postMessage({ source, packages, args: JSON.stringify(args) });
  });
}

// Connects a form to the runner and handles the button and status text.
function connect(form, packages, show) {
  const run = pythonRunner(packages);
  const button = form.querySelector("button[type=submit]");
  const status = document.getElementById("status");
  let loaded = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = loaded ? "Running…" : "Loading Python. The first run takes a little while…";
    try {
      const result = await run(Object.fromEntries(new FormData(form)));
      loaded = true;
      status.textContent = "Done.";
      show(result);
    } catch (error) {
      status.textContent = error.message.trim().split("\n").pop();
    }
    button.disabled = false;
  });
}
