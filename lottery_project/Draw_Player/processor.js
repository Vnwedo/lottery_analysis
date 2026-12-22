// Global references for the draw data
let referenceKeno = [];
let dailyLottoReference = [];
// NEW GLOBAL REFERENCE
let winningPositionsReference = []; 

const NUMBER_OF_DRAWS = 11;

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
    const allDailyDraws = [];
    const DRAW_SIZE = 5;

    if (dailyLottoReference.length % DRAW_SIZE !== 0) {
          document.getElementById('output').textContent += `\nWarning: Daily Lotto data is not a multiple of ${DRAW_SIZE}.`;
    }
    const actualNumberOfLottoDraws = Math.floor(dailyLottoReference.length / DRAW_SIZE);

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
 * @returns {number[][]} A list of Keno draw arrays (Day 1143 is at index 0).
 */
function dailyKeno() {
    const allKenoDraws = [];
    const DRAW_SIZE = 20;
    const referenceDay = 323;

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

        const currentKenoResults = referenceKeno.slice(i, i + DRAW_SIZE);
        
        if (currentKenoResults.length === DRAW_SIZE) {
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



/**
 * Main function to orchestrate the draw processing. 
 */
async function processDraws() {
    const output = document.getElementById('output');
    output.textContent = "Processing Lottery and Keno Draws...";
    
    try {
        await loadData();

        const dailyLottoDraws = dailyLotto();
        let dailyKenoDraws = dailyKeno();
        
        // FIX for Chronology: Reverse Keno draws to match Lotto's oldest-first order
        dailyKenoDraws.reverse(); 

        // Use the loaded data for winning positions
        const winningPositions = winningPositionsReference; 
        let resultsOutput = "";
        
        const minDraws = Math.min(dailyLottoDraws.length, dailyKenoDraws.length);

        if (minDraws === 0) {
            output.textContent = "Error: No complete draws found in one or both files.";
            return;
        }

        // FIX for Loop Index: Start at i=0 to process all draws, not just those from index 10 onwards
        for (let i = 0; i < minDraws; i++) {
            
            const lottoDraw = dailyLottoDraws[i];      // Lotto Day 1, Day 2, ...
            const kenoDraw = dailyKenoDraws[i];        // Keno Day 1133, Day 1134, ... (now oldest-first due to reverse())
            const generatedResult = [];

            // Extract numbers from the Keno draw
            for (const winPos of winningPositions) {
                const index = winPos - 1; 
                if (index >= 0 && index < kenoDraw.length) {
                    generatedResult.push(kenoDraw[index]);
                } else {
                    output.textContent += `\nWarning: Winning position ${winPos} is outside Keno draw size (20). Skipping.`;
                }
            }
            
            generatedResult.sort((a, b) => a - b);
            const commonCount = findCommonNumbers(generatedResult, lottoDraw);
            
            // Recalculate Keno day to reflect the original day count sequence (1143 - 11 + i + 1)
            const lottoDrawDay = i + 1; 
            const kenoDrawDay = (1143 - NUMBER_OF_DRAWS) + lottoDrawDay; 

            // Append output text
            resultsOutput += `\nDraw ${lottoDrawDay} (Lotto): [${lottoDraw.join(', ')}]`;
            resultsOutput += `\n  Keno Day ${kenoDrawDay}: Raw Keno: [${kenoDraw.join(', ')}]`;
            resultsOutput += `\n  Generated Result (from Keno Positions ${winningPositions.join(', ')}): [${generatedResult.join(', ')}]`;
            resultsOutput += `\n  Match Count: ${commonCount} common numbers with Lotto draw.`;
            resultsOutput += "\n";
        }

        output.textContent = resultsOutput;

    } catch (e) {
        if (!output.textContent.includes("Error")) {
            output.textContent += `\nAn unexpected error occurred: ${e.message}`;
        }
    }
}