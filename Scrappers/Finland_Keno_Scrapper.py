from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
import pandas as pd
import time
import re # For regular expressions to parse date and KunkkuNumero

def scrape_finland_keno_results(num_months_to_scrape):
    options = Options()
    options.add_argument("--headless")  # Run in headless mode
    options.add_argument("--disable-gpu") # Disable GPU usage
    options.add_argument("--log-level=3") # Suppress console logs from Chrome

    driver = webdriver.Chrome(options=options)
    all_results = []
    
    url = "https://www.lotteryextreme.com/finland/keno-results"

    try:
        print(f"Starting Finland Keno scrape with Selenium...")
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
                
                # Extract date and time using regex
                # Example format: "Keno   18.07.2025 15:00"
                draw_info_match = re.search(r'(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2})', date_text_raw)
                
                draw_date = ""
                draw_time = ""

                if draw_info_match:
                    date_part = draw_info_match.group(1) # DD.MM.YYYY
                    draw_time = draw_info_match.group(2) # HH:MM

                    # Convert DD.MM.YYYY to YYYY-MM-DD for consistency and sorting
                    day, month, year = date_part.split('.')
                    draw_date = f"{year}-{month}-{day}"
                else:
                    print(f"Warning: Could not parse date/time from '{date_text_raw}'")
                    draw_date = date_text_raw # Fallback
                
                # Get all individual numbers from the nested <li> elements
                numbers = [li.text.strip() for li in num_el.find_elements(By.TAG_NAME, "li")]
                winning_numbers = ", ".join(numbers)

                # Extract KunkkuNumero
                kunkku_numero = ""
                try:
                    kunkku_p_tag = num_el.find_element(By.TAG_NAME, "p")
                    kunkku_match = re.search(r'KunkkuNumero:\s*(\d+)', kunkku_p_tag.text.strip())
                    if kunkku_match:
                        kunkku_numero = kunkku_match.group(1)
                    else:
                        print(f"Warning: Could not parse KunkkuNumero from '{kunkku_p_tag.text.strip()}' for date {draw_date}")
                except Exception:
                    print(f"Warning: KunkkuNumero paragraph not found for date {draw_date}")

                current_month_data.append({
                    "Draw Date": draw_date,
                    "Draw Time": draw_time,
                    "Winning Numbers": winning_numbers,
                    "KunkkuNumero": kunkku_numero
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
    
    # Ensure 'Draw Date' and 'Draw Time' columns exist before operations
    if "Draw Date" in df.columns and "Draw Time" in df.columns:
        print(f"DataFrame created with columns: {df.columns.tolist()}")
        # Combine Date and Time for a comprehensive unique key
        df['Full Draw Time'] = pd.to_datetime(df['Draw Date'] + ' ' + df['Draw Time'], format='%Y-%m-%d %H:%M', errors='coerce')
        
        # Drop duplicates based on the full draw time, winning numbers, and KunkkuNumero
        df.drop_duplicates(subset=["Full Draw Time", "Winning Numbers", "KunkkuNumero"], inplace=True) 

        # Sort by 'Full Draw Time' in descending order
        df.sort_values(by="Full Draw Time", ascending=False, inplace=True) 
        
        # Reformat 'Draw Date' and 'Draw Time' after sorting if needed
        df["Draw Date"] = df["Full Draw Time"].dt.strftime('%Y-%m-%d')
        df["Draw Time"] = df["Full Draw Time"].dt.strftime('%H:%M') 
        df.drop(columns=['Full Draw Time'], inplace=True) # Drop the temporary combined column

        total_unique_entries = len(df)
        print(f"\nTotal unique entries scraped: {total_unique_entries}")
        output_filename = "finland_keno_results.csv"
        df.to_csv(output_filename, index=False)
        print(f"Results saved to {output_filename}")
    else:
        print(f"Error: Required date/time columns not found in the DataFrame despite data being collected. Columns found: {df.columns.tolist()}")
        print("First 5 rows of the raw data collected:\n", df.head())

# Run the function to scrape 15 months of data
scrape_finland_keno_results(15)
