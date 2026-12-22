// --- Global Variable to Store Results ---
let resultsString = ""; 

document
  .getElementById("fileForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    // Hide previous results/errors and show loading
    document.getElementById("resultsContainer").classList.add("hidden");
    document.getElementById("errorContainer").classList.add("hidden");
    document.getElementById("loading").classList.remove("hidden");
    // Hide download button initially
    document.getElementById("downloadButton").classList.add("hidden"); 

    const kenoFile = document.getElementById("kenoFile").files[0];
    const lottoFile = document.getElementById("dailyLottoFile").files[0];
    const initialDate = parseInt(
      document.getElementById("initialDraw").value,
      10,
    );
    const finalDate = parseInt(document.getElementById("finalDraw").value, 10);
    console.log("Final date is "+finalDate);

    try {
      if (!kenoFile || !lottoFile || isNaN(initialDate) || isNaN(finalDate)) {
        throw new Error(
          "Please ensure both files are selected and draw numbers are valid.",
        );
      }

      const kenoData = await readFileContent(kenoFile);
      const lottoData = await readFileContent(lottoFile);

      const startTime = performance.now();
      const results = processKenoData(
        kenoData,
        lottoData,
        initialDate,
        finalDate,
      );
      const duration = performance.now() - startTime;

      // 4. Display and Store Results
      resultsString = results; // Store the result content
      document.getElementById("loading").classList.add("hidden");
      document.getElementById("resultsOutput").textContent = results;
      document.getElementById("duration").textContent =
        `Processing Time: ${duration.toFixed(2)} milliseconds`;
      document.getElementById("resultsContainer").classList.remove("hidden");
      document.getElementById("downloadButton").classList.remove("hidden"); // Show button
    } catch (e) {
      // Handle errors
      document.getElementById("loading").classList.add("hidden");
      document.getElementById("errorMessage").textContent = e.message;
      document.getElementById("errorContainer").classList.remove("hidden");
    }
  });


// --- Download Functionality ---

document
  .getElementById("downloadButton")
  .addEventListener("click", () => {
    downloadResults(resultsString, "Positions.txt");
  });

/**
 * Creates a Blob from text content and triggers a file download.
 * @param {string} content - The text content to download.
 * @param {string} filename - The name for the downloaded file.
 */
function downloadResults(content, filename) {
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}


// Helper function to read file content asynchronously (UNCHANGED)
function readFileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) =>
      reject(new Error(`Failed to read file: ${file.name}`));
    reader.readAsText(file);
  });
}

/**
 * Core Keno processing logic adapted for browser environment. (UNCHANGED)
 * @param {string} kenoData - Content of BelgiumKeno.txt.
 * @param {string} lottoData - Content of dailyLotto.txt.
 * @param {number} initialDate - Starting draw number.
 * @param {number} finalDate - Ending draw number.
 * @returns {string} The formatted results output.
 */
function processKenoData(kenoData, lottoData, initialDate, finalDate) {
  let numberOfKenoDrawsUsed = 20;
  let resultsOutput = "";

  // 1. Process Keno Data
  // Use trim() to remove leading/trailing whitespace, then split
  const referenceKeno = kenoData
    .trim()
    .split(",")
    .map((s) => parseInt(s.trim(), 10));

  // 2. Process Lotto Data
  const dailyLottoReference = lottoData
    .trim()
    .split(",")
    .map((s) => parseInt(s.trim(), 10));

  // Check for parsing errors (NaN)
  if (referenceKeno.some(isNaN) || dailyLottoReference.some(isNaN)) {
    throw new Error("File content must contain only comma-separated numbers.");
  }

  const filter = new Array(37).fill(0);
  const dailyKeno = new Array(referenceKeno.length); // Use the length of parsed data
  let count = 0;
  let a = 0;
  let gtre = 1;

  let numberOfLottoDraws = dailyLottoReference.length / 5;
  let finalDateHelper = numberOfLottoDraws - finalDate;

  const perfectPoints = [];
  const lottoSet = new Set();

  // The original Java logic writes to a file, here we build a string

  for (let p = initialDate; p < initialDate + 1; p++, finalDate++) {
    for (
      let lottoStartingPosition = 5 * (p - 1),
        kenoStartingPosition = 20 * (323 - initialDate + 1); // Keno draw indexing logic
      kenoStartingPosition >= 20 * finalDateHelper &&
      lottoStartingPosition < 5 * finalDate;
      kenoStartingPosition -= 20, lottoStartingPosition += 5
    ) {
      const dailyLotto = new Array(5);
      for (let y = 0, dx = lottoStartingPosition; y < dailyLotto.length; y++) {
        dailyLotto[y] = dailyLottoReference[dx];
        dx++;
      }

      count += 1;

      // Populate dailyKeno (Copying all of referenceKeno)
      for (let i = 0; i < referenceKeno.length; i++) {
        dailyKeno[i] = referenceKeno[i];
      }

      // Extract the relevant segment (tre)
      const treStart = kenoStartingPosition + a;
      const treEnd = treStart + 20 * numberOfKenoDrawsUsed;
      // Use slice to get the sub-array
      const tre = dailyKeno.slice(treStart, treEnd);
      console.log(`${count}. [${dailyLotto.join(", ")}]  [${tre.join(", ")}]`);
      lottoSet.clear();
      for (const i of dailyLotto) {
        lottoSet.add(i);
      }

      let points = 0;
      //perfectPoints.length = 0; // Clear for the inner calculation run

      for (let i = 0; i < tre.length; i++) {
        const number = tre[i];
        if (number < 37 && !lottoSet.has(number)) {
          perfectPoints.push(i + 1);
          filter[number] = tre[i];
          points++;
        }
      }
    }

    // Append result for the outer loop iteration
    resultsOutput += perfectPoints.toString() + "\n";
    gtre++;

    lottoSet.clear(); // Lotto set is cleared after each outer loop iteration

    a -= 20;
  }

  return resultsOutput;
}