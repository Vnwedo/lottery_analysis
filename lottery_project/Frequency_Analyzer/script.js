document.addEventListener('DOMContentLoaded', () => {
    const kenoFileInput = document.getElementById('kenoFile');
    const resultsFileInput = document.getElementById('resultsFile');
    const maxDrawsInput = document.getElementById('maxDrawsToConsider');
    const targetRepetitionsInput = document.getElementById('targetRepetitions');
    const runAnalysisBtn = document.getElementById('runAnalysisBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const outputElement = document.getElementById('output');
    const statusElement = document.getElementById('status');

    let outputContent = ""; // Stores the content to be written to the output file

    // --- Core Functions ---

    // Reads file content using the FileReader API
    function readFileContent(file) {
        return new Promise((resolve, reject) => {
            if (!file) {
                return resolve(null); // Resolve with null if no file is selected
            }
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error(`Error reading file: ${e.target.error.name}`));
            reader.readAsText(file);
        });
    }

    // The main analysis function, translated from Java
    async function runAnalysis() {
        statusElement.textContent = "Processing files...";
        outputElement.textContent = "";
        outputContent = "";
        downloadBtn.disabled = true;
        const startTime = performance.now(); // Start time measurement

        const kenoFile = kenoFileInput.files[0];
        const resultsFile = resultsFileInput.files[0];

        if (!resultsFile) {
            statusElement.textContent = "Error: Please upload the Results File.";
            return;
        }

        const maxDrawsToConsider = parseInt(maxDrawsInput.value, 10);
        const targetRepetitions = parseInt(targetRepetitionsInput.value, 10);

        if (isNaN(maxDrawsToConsider) || maxDrawsToConsider < 1 || isNaN(targetRepetitions) || targetRepetitions < 1) {
            statusElement.textContent = "Error: Invalid analysis parameters.";
            return;
        }

        try {
            // 1. Read Keno File (for context, though its numbers are unused in the core logic)
            // The JS version skips the number parsing step for kenoFile as it's not used later.
            // let kenoContent = await readFileContent(kenoFile);

            // 2. Read Results File (the primary data source)
            const resultsContent = await readFileContent(resultsFile);
            if (!resultsContent) {
                 statusElement.textContent = "Error: Results file is empty.";
                 return;
            }

            // Split content by the separator (';') used in the Java code
            // The split array will contain strings like: "[n1,n2,n3,...]"
            const allResultsArrays = resultsContent.split(';').map(s => s.trim()).filter(s => s.length > 0);

            if (allResultsArrays.length === 0) {
                statusElement.textContent = "Error: Results file is empty or incorrectly formatted.";
                return;
            }

            // 3. Process the data and build the results
            for (let ht = 0; ht < allResultsArrays.length; ht++) {
                const drawSetString = allResultsArrays[ht];

                // Java's substring logic: get content between '[' and ']'
                let currentConcatenatedDraws = "";
                const startBracket = drawSetString.indexOf('[');
                const endBracket = drawSetString.indexOf(']');
                
                if (startBracket !== -1 && endBracket !== -1 && endBracket > startBracket) {
                     currentConcatenatedDraws = drawSetString.substring(startBracket + 1, endBracket);
                } else {
                     console.warn(`Skipping malformed draw set: ${drawSetString}`);
                     continue; 
                }

                // Split the concatenated string into individual number strings
                const allNumbersInString = currentConcatenatedDraws.split(',').map(s => s.trim()).filter(s => s.length > 0);

                // Parse all numbers into an integer array
                const parsedNumbers = [];
                for (const s of allNumbersInString) {
                    const number = parseInt(s, 10);
                    if (!isNaN(number)) {
                        parsedNumbers.push(number);
                    } else {
                        console.warn(`Warning: Skipping invalid number format: '${s}' in draw set ${ht + 1}`);
                        parsedNumbers.push(0); // Match Java's logic for ignoring invalid/zero numbers
                    }
                }

                // Identify the end points of individual draws (where the number sequence stops ascending)
                const drawEndIndices = [];
                for (let i = 0; i < parsedNumbers.length; i++) {
                    // Check if it's the last number OR the next number is NOT greater than the current one
                    if (i === parsedNumbers.length - 1 || parsedNumbers[i + 1] <= parsedNumbers[i]) {
                        drawEndIndices.push(i); // Store the index (0-based) of the last number of this draw
                    }
                }

                if (drawEndIndices.length < maxDrawsToConsider) {
                    console.info(`Info: Skipping line ${ht + 1}: Not enough individual draws (${drawEndIndices.length}) for a window of ${maxDrawsToConsider}`);
                    continue;
                }

                // Iterate through sliding windows
                for (let k = 0; k <= drawEndIndices.length - maxDrawsToConsider; k++) {
                    // Use a Map for frequency counting (more flexible than a fixed array in JS)
                    const frequencyCount = new Map();

                    // Determine the start and end indices in 'parsedNumbers' for this specific window
                    const windowStartIndexInParsedNumbers = (k === 0) ? 0 : drawEndIndices[k - 1] + 1;
                    const windowEndIndexInParsedNumbers = drawEndIndices[k + maxDrawsToConsider - 1];

                    // Populate frequencyCount
                    for (let numIdx = windowStartIndexInParsedNumbers; numIdx <= windowEndIndexInParsedNumbers; numIdx++) {
                        const number = parsedNumbers[numIdx];
                        if (number > 0) { // Only count positive numbers
                            frequencyCount.set(number, (frequencyCount.get(number) || 0) + 1);
                        }
                    }

                    // Find numbers that meet the 'targetRepetitions' criterion
                    const usefulPositions = [];
                    for (const [number, count] of frequencyCount.entries()) {
                        if (count >= targetRepetitions) {
                            usefulPositions.push(number);
                        }
                    }
                    
                    // Sort the positions for consistent output
                    usefulPositions.sort((a, b) => a - b);

                    // Build the output string
                    const windowInfo = `Draw Set: ${ht + 1}, Window Start Draw Index: ${k + 1} (considering ${maxDrawsToConsider} draws)\n`;
                    const positionsInfo = `Positions repeated ${targetRepetitions} times: [${usefulPositions.join(', ')}]\n`;
                    const countInfo = `Count of such positions: ${usefulPositions.length}\n\n`;

                    const resultBlock = windowInfo + positionsInfo + countInfo;
                    
                    outputContent += resultBlock;
                }
            }

            const endTime = performance.now();
            const durationSeconds = (endTime - startTime) / 1000;
            const durationMinutes = Math.floor(durationSeconds / 60);
            const remainingSeconds = Math.round(durationSeconds % 60);

            // Display results
            outputElement.textContent = outputContent.trim() || "No results found meeting the criteria.";
            downloadBtn.disabled = false;
            
            // Display duration in the status area
            statusElement.textContent = `Analysis complete in ${durationMinutes} minutes and ${remainingSeconds} seconds.`;

        } catch (error) {
            statusElement.textContent = `An error occurred: ${error.message}`;
            console.error(error);
        }
    }

    // --- Event Listeners ---

    runAnalysisBtn.addEventListener('click', runAnalysis);
    
    // Download functionality
    downloadBtn.addEventListener('click', () => {
        if (!outputContent) {
            alert("No content to download. Please run the analysis first.");
            return;
        }

        // Create a Blob from the output text
        const blob = new Blob([outputContent], { type: 'text/plain' });
        
        // Create a temporary anchor element
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `AnalysisOutput_${new Date().toISOString().slice(0, 10)}.txt`; // Suggested filename
        
        // Programmatically click the anchor to trigger download
        document.body.appendChild(a);
        a.click();
        
        // Clean up the temporary URL and element
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
    });
});