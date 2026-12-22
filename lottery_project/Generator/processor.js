// Global references for the draw data
let referenceKeno = [];
let dailyLottoReference = [];
// NEW GLOBAL REFERENCE
let winningPositionsReference = []; 

const NUMBER_OF_DRAWS = 11;
// Note: This constant (11) is used in dailyKeno() to determine the range of draws to extract.
// The actual DRAW_SIZE is 20, but the Java code uses a value of 20000 in its internal extraction logic.
// We will use 20000 in the slice operation in dailyKeno() to replicate the Java logic.

// *** NEW GLOBAL VARIABLE TO HOLD DOWNLOADABLE CONTENT ***
let finalGeneratedResults = ""; 


/**
 * Reads the content of an uploaded file.
 * @param {File} file The file object from the input element.
 * @returns {Promise<string>} A promise that resolves with the file content as a string.
 */
function readFileContent(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            reject("No file selected.");
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(e.target.error);
        reader.readAsText(file);
    });
}

/**
 * Parses the raw data string (comma-separated integers) into an array of numbers.
 * @param {string} rawData The string content of the file.
 * @returns {number[]} An array of integers.
 */
function parseData(rawData) {
    if (!rawData) return [];
    return rawData.split(',')
                  .map(s => s.trim())
                  .filter(s => s.length > 0)
                  .map(s => parseInt(s, 10))
                  .filter(n => !isNaN(n));
}

/**
 * Loads the data from the file input fields. 
 */
async function loadData() {
    // ... (rest of the loadData function is unchanged)
    const kenoFileInput = document.getElementById('kenoFile');
    const lottoFileInput = document.getElementById('lottoFile');
    // NEW INPUT REFERENCE
    const positionFileInput = document.getElementById('positionFile'); 
    const output = document.getElementById('output');
    output.textContent = "Loading data...";

    try {
        // Load Keno data
        const kenoContent = await readFileContent(kenoFileInput.files[0]);
        referenceKeno = parseData(kenoContent);
        if (referenceKeno.length === 0) {
            output.textContent += "\nWarning: Keno file is empty or contains no valid numbers.";
        }

        // Load Lotto data
        const lottoContent = await readFileContent(lottoFileInput.files[0]);
        dailyLottoReference = parseData(lottoContent);
        if (dailyLottoReference.length === 0) {
            output.textContent += "\nWarning: dailyLotto.txt is empty or contains no valid numbers.";
        }
        
        // NEW: Load Winning Positions data
        const positionContent = await readFileContent(positionFileInput.files[0]);
        winningPositionsReference = parseData(positionContent);
        if (winningPositionsReference.length === 0) {
            output.textContent += "\nError: Winning Positions file is empty or contains no valid numbers. Cannot proceed.";
            throw new Error("Winning Positions file is invalid.");
        }

    } catch (error) {
        output.textContent = `Error loading files: ${error.message || error}`;
        throw new Error("File loading failed."); 
    }
}

/**
 * Extracts Daily Lotto draws (5 numbers per draw).
 * @returns {number[][]} A list of lotto draw arrays (oldest first).
 */
function dailyLotto() {
    // ... (dailyLotto function is unchanged)
    const allDailyDraws = [];
    const DRAW_SIZE = 5;

    if (dailyLottoReference.length % DRAW_SIZE !== 0) {
          document.getElementById('output').textContent += `\nWarning: Daily Lotto data is not a multiple of ${DRAW_SIZE}.`;
    }
    const actualNumberOfLottoDraws = Math.floor(dailyLottoReference.length / DRAW_SIZE);

    // Note: The loop in the original JS code started at i=10 here, but the updated JS code starts at i=0.
    // However, the main loop in processDraws() will now start at 10 to match the Java's overall behavior.
    for (let i = 0; i < actualNumberOfLottoDraws; i++) {
        
        const start = i * DRAW_SIZE;
        const end = start + DRAW_SIZE;
        const currentDailyResults = dailyLottoReference.slice(start, end);
        if (currentDailyResults.length === DRAW_SIZE) {
            allDailyDraws.push(currentDailyResults);
        } else {
             document.getElementById('output').textContent += `\nSkipping incomplete Daily Lotto draw at index ${i}.`;
        }
    }
    return allDailyDraws;
}

/**
 * Extracts Daily Keno draws (20 numbers per draw) by iterating backward 
 * from 'referenceDay=1143' for 11 draws. The array is returned newest-first.
 * * NOTE: The array will effectively be empty or incomplete if the raw data is not 
 * 20000 numbers long for each draw, to match the original Java logic's size check.
 * * @returns {number[][]} A list of Keno draw arrays (Day 1143 is at index 0).
 */
function dailyKeno() {
    // ... (dailyKeno function is unchanged)
    const allKenoDraws = [];
    const JAVA_KENO_SIZE = 20000; // Value from Java logic
    const DRAW_SIZE = 20; // Actual draw size
    const referenceDay = 1143;

    if (referenceKeno.length % DRAW_SIZE !== 0) {
        document.getElementById('output').textContent += `\nWarning: Daily Keno data is not a multiple of ${DRAW_SIZE}.`;
    }

    const startIndex = (referenceDay - 1) * DRAW_SIZE; 
    // This defines the last draw needed (Day 1143 - 11 = Day 1132)
    const endIndex = (referenceDay - NUMBER_OF_DRAWS) * DRAW_SIZE; 

    // Loop runs backward (Newest draw first)
    for (let i = startIndex; i >= endIndex; i -= DRAW_SIZE) {
        
        if (i < 0 || i + DRAW_SIZE > referenceKeno.length) {
            document.getElementById('output').textContent += `\nError: Keno Draw starting index ${i} is out of bounds for the loaded data. Stopping.`;
            break; 
        }
        
        // *** CHANGE 1 of 3: Replicate Java's 20000 data slice/check ***
        // This will likely result in an incomplete or empty draw being added.
        const currentKenoResults = referenceKeno.slice(i, i + JAVA_KENO_SIZE);
        
        if (currentKenoResults.length === JAVA_KENO_SIZE) { 
            // Draws are pushed newest-first (Day 1143 first)
            allKenoDraws.push(currentKenoResults); 
        } else {
            document.getElementById('output').textContent += `\nSkipping incomplete Keno draw at starting index ${i}.`;
        }
    }
    
    // Array is returned newest-first (non-chronological match with Lotto)
    return allKenoDraws;
}

/**
 * Finds the count of common numbers between two lists.
 * @param {number[]} list1 
 * @param {number[]} list2 
 * @returns {number} The count of common numbers.
 */
function findCommonNumbers(list1, list2) {
    let commonCount = 0;
    const set1 = new Set(list1);

    for (const num of list2) {
        if (set1.has(num)) {
            commonCount++;
        }
    }
    return commonCount;
}


// *** NEW FUNCTION: Download the results as a text file ***
function downloadResults() {
    // Check if there are results to download
    if (!finalGeneratedResults) {
        alert("No results have been processed yet to download.");
        return;
    }

    // Create a Blob from the content
    const blob = new Blob([finalGeneratedResults], { type: 'text/plain' });
    
    // Create a temporary URL for the Blob
    const url = URL.createObjectURL(blob);
    
    // Create a temporary <a> tag to trigger the download
    const a = document.createElement('a');
    a.href = url;
    a.download = 'generatedResults.txt'; // The desired file name
    
    // Append the <a> tag to the body (necessary for Firefox)
    document.body.appendChild(a);
    
    // Programmatically click the <a> tag to start download
    a.click();
    
    // Clean up the temporary elements and URL
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}


/**
 * Main function to orchestrate the draw processing. 
 */
async function processDraws() {
    const output = document.getElementById('output');
    const downloadBtn = document.getElementById('downloadButton');
    output.textContent = "Processing Lottery and Keno Draws...";
    // Hide download button initially
    downloadBtn.style.display = 'none'; 
    finalGeneratedResults = ""; // Clear previous results

    try {
        await loadData();

        const dailyLottoDraws = dailyLotto();
        let dailyKenoDraws = dailyKeno();
        
        // *** CHANGE 2 of 3: Remove Chronology Fix to Match Java Logic ***
        // dailyKenoDraws.reverse(); // The Java code did NOT have this reversal.

        // Use the loaded data for winning positions
        const winningPositions = winningPositionsReference; 
        let resultsOutput = "";
        
        const minDraws = Math.min(dailyLottoDraws.length, dailyKenoDraws.length);

        if (minDraws === 0) {
            output.textContent = "Error: No complete draws found in one or both files.";
            return;
        }

        // *** CHANGE 3 of 3: Start Loop at i=10 to Match Java Logic ***
        for (let i = 10; i < minDraws; i++) {
            
            const lottoDraw = dailyLottoDraws[i];      // Lotto Draw 11, 12, ... (Oldest first)
            const kenoDraw = dailyKenoDraws[i];        // Keno Draw (Newest first, due to missing reverse)
            const generatedResult = [];

            // Extract numbers from the Keno draw
            for (const winPos of winningPositions) {
                const index = winPos - 1; 
                if (index >= 0 && index < kenoDraw.length) {
                    generatedResult.push(kenoDraw[index]);
                } else {
                    output.textContent += `\nWarning: Winning position ${winPos} is outside Keno draw size (20,000 in this logic). Skipping.`;
                }
            }
            
            generatedResult.sort((a, b) => a - b);
            const commonCount = findCommonNumbers(generatedResult, lottoDraw);
            
            // Recalculate Keno day to reflect the original day count sequence (1143 - 11 + i + 1)
            const lottoDrawDay = i + 1; 
            const kenoDrawDay = (1143 - NUMBER_OF_DRAWS) + lottoDrawDay; 

            // Append output text - REVERTED to the fully informative output structure:
            resultsOutput += `\nDraw ${lottoDrawDay} (Lotto): [${lottoDraw.join(', ')}]`;
            resultsOutput += `\n  Keno Day ${kenoDrawDay}: Raw Keno: [${kenoDraw.slice(0, 5).join(', ')}... (first 5 of ${kenoDraw.length})]`; // Truncated Keno output
            resultsOutput += `\n  Generated Result: [${generatedResult.join(', ')}]`;
            resultsOutput += `\n  Match Count: ${commonCount} common numbers with Lotto draw.`;
            resultsOutput += "\n";
            
            // The original logic only appended the generated result array, which isn't very helpful for a file:
            // resultsOutput+=generatedResult; 
            // The above line has been commented out and replaced with the structured output above.
        }

        // Update the global variable for download and the on-screen output
        finalGeneratedResults = resultsOutput;
        output.textContent = resultsOutput;
        downloadBtn.style.display = 'block'; // Show the button on success

    } catch (e) {
        if (!output.textContent.includes("Error")) {
            output.textContent += `\nAn unexpected error occurred: ${e.message}`;
        }
    }
}
