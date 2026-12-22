from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By # Keep By for clarity, even if not explicitly used with WebDriverWait
import pandas as pd
import time

def scrape_lotto_results_selenium_original(num_months_to_scrape):
    options = Options()
    options.add_argument("--headless")  # Still run in headless mode
    options.add_argument("--disable-gpu") # Add this to reduce errors/resource
    options.add_argument("--log-level=3") # Suppress console logs from Chrome

    driver = webdriver.Chrome(options=options)
    all_results = []

    try:
        print("Starting Daily Lotto scrape with Selenium (original logic)...")
        print("Navigating to https://www.lotteryextreme.com/south_africa/dailylotto-results_history...")
        driver.get("https://www.lotteryextreme.com/south_africa/dailylotto-results_history")
        time.sleep(5) # A general wait to ensure initial page load, adjust if needed

        for i in range(num_months_to_scrape):
            # --- Current Month Scraping ---
            # Your existing logic for finding elements (e.g., by class, tag, etc.)
            # Assuming you have specific class names or structure that works for date and numbers
            # If your working code uses different selectors, put them here.
            
            # Example (adjust these selectors to what *your working code* uses):
            date_elements = driver.find_elements(By.CLASS_NAME, "draw_date") # Example, use your actual working selector
            number_elements = driver.find_elements(By.CLASS_NAME, "winning_numbers") # Example, use your actual working selector
            
            # If your working code uses find_elements_by_xpath, use that:
            # date_elements = driver.find_elements_by_xpath("//td[@class='draw_date']") # Old way
            # number_elements = driver.find_elements_by_xpath("//td[@class='winning_numbers']") # Old way

            # --- Important: Add a check for elements found ---
            if not date_elements or not number_elements or len(date_elements) != len(number_elements):
                print(f"Warning: Could not find all elements or count mismatch for iteration {i}.")
                print(f"  Dates found: {len(date_elements)}, Numbers found: {len(number_elements)}")
                # If no data is found, skip to next iteration or break if it's critical
                break # Break if we can't find data, no point continuing

            current_month_data = []
            for date_el, num_el in zip(date_elements, number_elements):
                date_str = date_el.text.strip()
                numbers_str = num_el.text.strip()
                current_month_data.append({"Draw Date": date_str, "Winning Numbers": numbers_str})
            
            print(f"Scraped {len(current_month_data)} entries for the current month.")
            all_results.extend(current_month_data)

            # --- Navigate to Previous Month ---
            if i < num_months_to_scrape - 1:
                try:
                    # Your existing logic for finding the "Previous month" button/link
                    # Example (adjust this selector to what *your working code* uses):
                    prev_month_button = driver.find_element(By.LINK_TEXT, "Previous month") # Example, use your actual working selector
                    
                    # If your working code uses find_element_by_xpath, use that:
                    # prev_month_button = driver.find_element_by_xpath("//a[contains(text(), 'Previous month')]") # Old way

                    print(f"Clicking 'Previous month' button for iteration {i}...")
                    prev_month_button.click()
                    time.sleep(5) # A general wait for the new page to load, adjust as needed
                except Exception as e:
                    print(f"Could not find or click 'Previous month' button for iteration {i}: {e}")
                    print("Finished navigating through specified months (or button not found).")
                    break
        
        print("\nFinished navigating through specified months.")

    except Exception as e:
        print(f"An unexpected error occurred during scraping: {e}")
        import traceback
        traceback.print_exc() # Print full traceback for debugging
    finally:
        driver.quit() # Always quit the driver

    # --- Data Processing (ensuring 'Draw Date' exists) ---
    if not all_results:
        print("\nWARNING: No data was scraped. 'all_results' list is empty.")
        return # Exit the function if no data

    df = pd.DataFrame(all_results)
    
    # Crucial check: Ensure 'Draw Date' column exists before operations
    if "Draw Date" in df.columns:
        print(f"DataFrame created with columns: {df.columns.tolist()}")
        df.drop_duplicates(subset=["Draw Date", "Winning Numbers"], inplace=True)
        df["Draw Date"] = pd.to_datetime(df["Draw Date"])
        df.sort_values(by="Draw Date", ascending=False, inplace=True)
        df["Draw Date"] = df["Draw Date"].dt.strftime('%Y-%m-%d')

        total_unique_entries = len(df)
        print(f"\nTotal unique entries scraped: {total_unique_entries}")
        output_filename = "daily_lotto_results_original_logic.csv"
        df.to_csv(output_filename, index=False)
        print(f"Results saved to {output_filename}")
    else:
        print(f"Error: 'Draw Date' column not found in the DataFrame despite data being collected. Columns found: {df.columns.tolist()}")
        print("First 5 rows of the raw data collected:\n", df.head())


# Run the function
scrape_lotto_results_selenium_original(15) # Example: 15 months back from July 2025 is April 2024
