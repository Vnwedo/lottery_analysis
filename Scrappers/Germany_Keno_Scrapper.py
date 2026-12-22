from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
import pandas as pd
import time
import re

def scrape_germany_keno_results(num_months_to_scrape):
    options = Options()
    options.add_argument("--headless")  # Run in headless mode
    options.add_argument("--disable-gpu") # Disable GPU usage
    options.add_argument("--log-level=3") # Suppress console logs from Chrome

    driver = webdriver.Chrome(options=options)
    all_results = []
    
    url = "https://www.lotteryextreme.com/germany-keno/results"

    try:
        print(f"Starting Germany Keno scrape with Selenium...")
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
                date_text_raw = date_el.text.strip()
                
                # Extract date and day of week using regex
                # Example format: "Keno   17.07.2025 Thursday"
                draw_info_match = re.search(r'(\d{2}\.\d{2}\.\d{4})\s+([A-Za-z]+)', date_text_raw)
                
                draw_date_str = ""
                draw_day_of_week = ""

                if draw_info_match:
                    date_part = draw_info_match.group(1) # DD.MM.YYYY
                    draw_day_of_week = draw_info_match.group(2) # Thursday, Wednesday etc.

                    # Convert DD.MM.YYYY to YYYY-MM-DD for consistency and sorting
                    day, month, year = date_part.split('.')
                    draw_date_str = f"{year}-{month}-{day}"
                else:
                    print(f"Warning: Could not parse date/day from '{date_text_raw}'")
                    draw_date_str = date_text_raw # Fallback
                
                # Get all individual numbers from the nested <li> elements
                numbers = [li.text.strip() for li in num_el.find_elements(By.TAG_NAME, "li")]
                winning_numbers = ", ".join(numbers)

                # Extract Plus 5 number
                plus_5_number = ""
                try:
                    plus_5_p_tag = num_el.find_element(By.TAG_NAME, "p")
                    plus_5_match = re.search(r'Plus 5:\s*(\d+)', plus_5_p_tag.text.strip())
                    if plus_5_match:
                        plus_5_number = plus_5_match.group(1)
                    else:
                        print(f"Warning: Could not parse Plus 5 Number from '{plus_5_p_tag.text.strip()}' for date {draw_date_str}")
                except Exception:
                    print(f"Warning: Plus 5 Number paragraph not found for date {draw_date_str}")

                current_month_data.append({
                    "Draw Date": draw_date_str,
                    "Draw Day": draw_day_of_week,
                    "Winning Numbers": winning_numbers,
                    "Plus 5 Number": plus_5_number
                })
            
            print(f"Scraped {len(current_month_data)} entries for {current_month_year}.")
            all_results.extend(current_month_data)

            # --- Navigate to Previous Month ---
            if i < num_months_to_scrape - 1:
                try:
                    # Find the "Previous month" button.
                    prev_month_button = driver.find_element(By.CSS_SELECTOR, "button[name='year_month_button'][type='submit']")
                    
                    # Ensure it's the correct button for navigating back by checking its value
                    prev_month_value = prev_month_button.get_attribute("value")
                    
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
    
    # Ensure relevant columns exist for operations
    if "Draw Date" in df.columns and "Draw Day" in df.columns:
        print(f"DataFrame created with columns: {df.columns.tolist()}")
        
        # Convert 'Draw Date' to datetime objects for proper sorting
        df['Draw Date'] = pd.to_datetime(df['Draw Date'], errors='coerce')

        # Drop duplicates based on the combined identifier and winning numbers
        df.drop_duplicates(subset=["Draw Date", "Draw Day", "Winning Numbers", "Plus 5 Number"], inplace=True) 

        # Sort by 'Draw Date' (descending)
        df.sort_values(by=["Draw Date"], ascending=[False], inplace=True) 
        
        # Reformat 'Draw Date' to YYYY-MM-DD string after sorting
        df["Draw Date"] = df["Draw Date"].dt.strftime('%Y-%m-%d')
        
        total_unique_entries = len(df)
        print(f"\nTotal unique entries scraped: {total_unique_entries}")
        output_filename = "germany_keno_results.csv"
        df.to_csv(output_filename, index=False)
        print(f"Results saved to {output_filename}")
    else:
        print(f"Error: Required columns not found in the DataFrame despite data being collected. Columns found: {df.columns.tolist()}")
        print("First 5 rows of the raw data collected:\n", df.head())

# Run the function to scrape 15 months of data
scrape_germany_keno_results(15)
