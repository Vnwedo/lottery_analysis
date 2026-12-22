from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
import pandas as pd
import time
import re # For regular expressions to parse date

def scrape_belgium_keno_results_original(num_months_to_scrape):
    options = Options()
    options.add_argument("--headless")  # Run in headless mode
    options.add_argument("--disable-gpu") # Disable GPU usage
    options.add_argument("--log-level=3") # Suppress console logs from Chrome

    driver = webdriver.Chrome(options=options)
    all_results = []
    
    url = "https://www.lotteryextreme.com/belgium/keno-results"

    try:
        print(f"Starting Belgium Keno scrape with Selenium (original logic)...")
        print(f"Navigating to {url}...")
        driver.get(url)
        time.sleep(5) # Initial wait for the page to fully load

        for i in range(num_months_to_scrape):
            # --- Current Month Scraping ---
            print(f"\n--- Scraping data for iteration {i} (Current URL: {driver.current_url}) ---")
            
            # Extract month/year from the input field to know what month we're on
            try:
                current_month_year_input = driver.find_element(By.ID, "selectmonth")
                current_month_year = current_month_year_input.get_attribute("value")
                print(f"Currently scraping results for month/year: {current_month_year}")
            except Exception:
                print("Could not find month/year input field.")
                current_month_year = "Unknown Month" # Fallback

            # Selectors based on the provided HTML for dates and numbers
            date_elements_td = driver.find_elements(By.CSS_SELECTOR, "tr.cy > td.cx")
            number_elements_td = driver.find_elements(By.CSS_SELECTOR, "tr.cy + tr > td.c1")

            if not date_elements_td or not number_elements_td or len(date_elements_td) != len(number_elements_td):
                print(f"Warning: Mismatch in elements found for iteration {i}.")
                print(f"  Dates found: {len(date_elements_td)}, Numbers found: {len(number_elements_td)}")
                # If no data is found, it's likely we've reached the end or there's an issue.
                break 

            current_month_data = []
            for date_el, num_el in zip(date_elements_td, number_elements_td):
                date_text = date_el.text.strip()
                
                # Use regex to extract just the date (e.g., "17/07/2025")
                match = re.search(r'(\d{2}/\d{2}/\d{4})', date_text)
                draw_date = match.group(1) if match else date_text # Fallback to full text if regex fails
                
                # Get all individual numbers from the nested <li> elements
                numbers = [li.text.strip() for li in num_el.find_elements(By.TAG_NAME, "li")]
                winning_numbers = ", ".join(numbers)
                
                current_month_data.append({"Draw Date": draw_date, "Winning Numbers": winning_numbers})
            
            print(f"Scraped {len(current_month_data)} entries for {current_month_year}.")
            all_results.extend(current_month_data)

            # --- Navigate to Previous Month ---
            if i < num_months_to_scrape - 1:
                try:
                    # Find the "Previous month" button.
                    # It's a button with name="year_month_button" and type="submit"
                    # The value attribute of this button is the date of the previous month (e.g., "2025-06")
                    # We can target it by its name attribute, and then filter by type.
                    prev_month_button = driver.find_element(By.CSS_SELECTOR, "button[name='year_month_button'][type='submit']")
                    
                    # Ensure it's the correct button for navigating back.
                    # The page has two submit buttons, one without a value attribute, and the "Previous month" button.
                    # The "Previous month" button's value attribute contains the date.
                    prev_month_value = prev_month_button.get_attribute("value")
                    
                    # To be extra sure, we can check its parent TD's style or text if needed.
                    # Based on your HTML, it's inside a TD with text-align:left, and the button has the month as its text.
                    # We assume it's the correct button if its value attribute contains a date.
                    if re.match(r'\d{4}-\d{2}', prev_month_value): # Check if value looks like a year-month
                        print(f"Clicking 'Previous month' button with value: '{prev_month_value}'")
                        prev_month_button.click()
                        time.sleep(5) # Wait for the new page content to load
                    else:
                        print("Found a button with 'year_month_button' name, but its value doesn't look like a month. Stopping navigation.")
                        break # Stop if we can't find the correct navigation button
                        
                except Exception as e:
                    print(f"Could not find or click 'Previous month' button for iteration {i}: {e}")
                    print("This might be the end of available history or a selector issue. Breaking.")
                    break
        
        print("\nFinished navigation loop.")

    except Exception as e:
        print(f"An unexpected error occurred during scraping: {e}")
        import traceback
        traceback.print_exc() # Print full traceback for debugging
    finally:
        driver.quit() # Always quit the driver

    # --- Data Processing ---
    if not all_results:
        print("\nWARNING: No data was scraped. 'all_results' list is empty.")
        return # Exit the function if no data

    df = pd.DataFrame(all_results)
    
    # Ensure 'Draw Date' column exists before operations
    if "Draw Date" in df.columns:
        print(f"DataFrame created with columns: {df.columns.tolist()}")
        df.drop_duplicates(subset=["Draw Date", "Winning Numbers"], inplace=True)
        # Convert date to datetime, handling the "DD/MM/YYYY" format
        df["Draw Date"] = pd.to_datetime(df["Draw Date"], format='%d/%m/%Y', errors='coerce') 
        df.sort_values(by="Draw Date", ascending=False, inplace=True)
        df["Draw Date"] = df["Draw Date"].dt.strftime('%Y-%m-%d')

        total_unique_entries = len(df)
        print(f"\nTotal unique entries scraped: {total_unique_entries}")
        output_filename = "belgium_keno_results.csv"
        df.to_csv(output_filename, index=False)
        print(f"Results saved to {output_filename}")
    else:
        print(f"Error: 'Draw Date' column not found in the DataFrame despite data being collected. Columns found: {df.columns.tolist()}")
        print("First 5 rows of the raw data collected:\n", df.head())


# Run the function to scrape 15 months of data
# As of July 2025, 15 months back would go to April 2024.
scrape_belgium_keno_results_original(15)
