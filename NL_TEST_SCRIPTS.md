# Natural Language Test Scripts

Test scripts for the NL Automation feature. Copy and paste these into the NL input field at http://localhost:3000/nl

---

## Basic Tests (Rule-Based - No API Key Required)

### Test 1: Simple Navigation
```
go to google.com
```

### Test 2: Navigation with Screenshot
```
1. go to example.com
2. take a screenshot
```

### Test 3: Search Flow
```
1. go to google.com
2. type "playwright automation" in the search box
3. click the search button
```

### Test 4: Form Filling
```
1. navigate to github.com/login
2. fill in the username field with "testuser"
3. fill in the password field with "testpass123"
4. take a screenshot
```

### Test 5: Multiple Actions
```
1. open bing.com
2. wait for the page to load
3. type "browser automation testing" in the search input
4. press Enter
5. wait 2 seconds
6. take a screenshot
```

---

## Intermediate Tests (May Use AI)

### Test 6: E-commerce Search
```
1. go to amazon.com
2. search for "mechanical keyboard"
3. wait for results to load
4. take a screenshot of the results
```

### Test 7: News Site Navigation
```
1. navigate to news.ycombinator.com
2. wait for the page to load
3. click on the first article
4. take a screenshot
```

### Test 8: Wikipedia Research
```
1. go to wikipedia.org
2. search for "artificial intelligence"
3. wait for the article to load
4. scroll down
5. take a screenshot
```

### Test 9: Social Media Check
```
1. open twitter.com
2. wait for page load
3. take a screenshot
4. scroll down twice
5. take another screenshot
```

---

## Advanced Tests (Requires AI/OpenRouter API Key)

### Test 10: Complex Multi-Step
```
1. Go to google.com
2. Search for "best programming languages 2024"
3. Click on the first search result
4. Wait for the page to load completely
5. Scroll down to see more content
6. Take a screenshot of the page
7. Go back to Google
8. Search for something else
```

### Test 11: Data Extraction Flow
```
1. Navigate to quotes.toscrape.com
2. Wait for the page to load
3. Find the first quote on the page
4. Take a screenshot
5. Click on the "Next" button
6. Take another screenshot
```

### Test 12: Login Flow Simulation
```
1. Go to the-internet.herokuapp.com/login
2. Enter "tomsmith" in the username field
3. Enter "SuperSecretPassword!" in the password field
4. Click the login button
5. Wait for the dashboard to load
6. Take a screenshot to verify login success
```

### Test 13: Interactive Elements
```
1. Navigate to the-internet.herokuapp.com/checkboxes
2. Click on the first checkbox
3. Click on the second checkbox
4. Take a screenshot
5. Go back
6. Visit the dropdown page
7. Select an option from the dropdown
```

---

## Voice-Friendly Commands (Natural Speech)

### Test 14: Conversational Style
```
Please go to Google and search for the weather in San Francisco, then take a screenshot of the results
```

### Test 15: Step-by-Step Instructions
```
First, open up DuckDuckGo search engine. Then type in a search for "privacy focused browsers". After that, wait for the results and capture a screenshot.
```

---

## Error Handling Tests

### Test 16: Invalid URL (Should Handle Gracefully)
```
go to notarealwebsite12345.fake
```

### Test 17: Element Not Found (Should Report Error)
```
1. go to example.com
2. click on the non-existent button
```

---

## Performance Tests

### Test 18: Rapid Navigation
```
1. go to google.com
2. go to bing.com
3. go to duckduckgo.com
4. go to yahoo.com
5. take a screenshot
```

### Test 19: Long Form Test
```
1. Open the website example.com
2. Wait for 1 second
3. Take a screenshot
4. Navigate to google.com
5. Wait for the search page to load
6. Type "automated testing" in the search box
7. Press the Enter key
8. Wait for 2 seconds for results
9. Take a screenshot of the search results
10. Scroll down the page
11. Take another screenshot
12. Go back to the previous page
13. Take a final screenshot
```

---

## Tips for Best Results

1. **Simple commands work best with rule-based parsing:**
   - "go to [url]"
   - "click [element]"
   - "type [text] in [field]"
   - "take a screenshot"
   - "wait [X] seconds"

2. **Use numbered lists for multi-step commands**

3. **Be specific about elements:**
   - "click the login button" ✓
   - "click it" ✗

4. **Use quotation marks for exact text:**
   - `type "hello world" in the search box`

5. **For complex commands, ensure OpenRouter API key is configured in Settings**

---

## Expected Command Conversions

| Natural Language | Agent-Browser Command |
|-----------------|----------------------|
| go to google.com | `open https://google.com` |
| click the submit button | `click "button:Submit"` |
| type hello in the search box | `fill "search box" "hello"` |
| wait 3 seconds | `wait 3000` |
| take a screenshot | `screenshot` |
| scroll down | `scroll down` |
| press Enter | `press Enter` |

---

## Debugging

If commands fail:
1. Check the Execution Logs for error details
2. Try "Show Browser" mode to see what's happening
3. Use simpler, more specific commands
4. Check the generated Playwright code before executing
5. Verify the element exists on the page (use snapshot)
