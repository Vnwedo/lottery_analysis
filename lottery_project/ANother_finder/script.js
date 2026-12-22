// Variable to store the results content after processing
let savedResultsContent = null;

// Helper function to read file content asynchronously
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
 * Triggers a file download in the browser.
 * @param {string} content - The text content of the file.
 * @param {string} filename - The name of the file to download.
 */
function downloadFile(content, filename) {
  // 1. Create a Blob object from the content
  const blob = new Blob([content], { type: "text/plain" });

  // 2. Create a temporary anchor element
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = url;
  a.download = filename;

  // 3. Programmatically click the anchor to trigger download
  document.body.appendChild(a);
  a.click();

  // 4. Clean up the temporary objects
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Handles the click event for the download button.
 */
function handleDownloadClick() {
  if (savedResultsContent) {
    downloadFile(savedResultsContent, "Positions.txt");
  } else {
    alert("No results to download. Please run the calculation first.");
  }
}

/**
 * Core Keno processing logic adapted for browser environment.
 */
function processKenoData(kenoData, lottoData, initialDate, finalDate) {
  let numberOfKenoDrawsUsed = 20;
  let resultsOutput = "";

  // 1. Process Keno Data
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

  const dailyKeno = new Array(referenceKeno.length);
  // filter is not used in the final output, but kept for logic consistency
  // const filter = new Array(37).fill(0); 
  let count = 0;
  let a = 0;

  // Assuming max draw number is 1143 (based on your Java code indexing 1143-initialDate)
  const MAX_KENO_DRAW = 323; 

  let numberOfLottoDraws = dailyLottoReference.length / 5;
  let finalDateHelper = numberOfLottoDraws - finalDate;

  // Initialize perfectPoints array - it will accumulate all points from all combinations
  const perfectPoints = []; 
  const lottoSet = new Set();

  // Outer loop: Runs only once, controlling the finalDate and a variable increment
  for (let p = initialDate; p < initialDate + 1; p++, finalDate++) {
    for (
      let lottoStartingPosition = 5 * (p - 1),
        // Adjusted the Keno starting position index logic to match the Java intent
        kenoStartingPosition = 20 * (MAX_KENO_DRAW - initialDate + 1); 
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
      const tre = dailyKeno.slice(treStart, treEnd);
      
      // console.log(`${count}. [${dailyLotto.join(", ")}]  [${tre.join(", ")}]`);

      lottoSet.clear();
      for (const i of dailyLotto) {
        lottoSet.add(i);
      }

      let points = 0;
      // *** FIX: perfectPoints is NOT cleared here, allowing accumulation ***

      for (let i = 0; i < tre.length; i++) {
        const number = tre[i];
        if (number < 37 && !lottoSet.has(number)) {
          perfectPoints.push(i + 1);
          // filter[number] = tre[i]; // filter is not used in output
          points++;
        }
      }
    }

    // Append result for the outer loop iteration (which is the entire accumulated result)
    resultsOutput += perfectPoints.toString() + "\n";
    
    // Clear the accumulated results after they have been saved to the output string
    perfectPoints.length = 0; 

    // lottoSet.clear(); // Already cleared at the start of the inner loop iteration

    a -= 20;
  }

  return resultsOutput;
}

// Attach the main processing function to the form submission
document
  .getElementById("fileForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    // Reset status and hide containers
    document.getElementById("resultsContainer").classList.add("hidden");
    document.getElementById("errorContainer").classList.add("hidden");
    document.getElementById("downloadButton").classList.add("hidden");
    document.getElementById("loading").classList.remove("hidden");
    savedResultsContent = null; // Clear previous results

    const kenoFile = document.getElementById("kenoFile").files[0];
    const lottoFile = document.getElementById("dailyLottoFile").files[0];
    const initialDate = parseInt(
      document.getElementById("initialDraw").value,
      10,
    );
    const finalDate = parseInt(document.getElementById("finalDraw").value, 10);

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

      // Store the results for the download button
      savedResultsContent = results; 

      // Display the status and the button
      document.getElementById("loading").classList.add("hidden");
      document.getElementById("resultsOutput").textContent = 
          `Processing complete! Click the button below to download the 'Positions.txt' file.`;
      document.getElementById("duration").textContent =
        `Processing Time: ${duration.toFixed(2)} milliseconds`;
      
      // Show the container and the download button
      document.getElementById("resultsContainer").classList.remove("hidden");
      document.getElementById("downloadButton").classList.remove("hidden");
      
    } catch (e) {
      // Handle errors
      document.getElementById("loading").classList.add("hidden");
      document.getElementById("errorMessage").textContent = e.message;
      document.getElementById("errorContainer").classList.remove("hidden");
    }
  });