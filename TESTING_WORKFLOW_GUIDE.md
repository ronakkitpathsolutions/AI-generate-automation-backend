# Testing Workflow Guide

This guide demonstrates the improved two-step testing workflow:

## Step 1: Manual Recording (type: "manual")
Record user actions across multiple browsers and store them in the database.

## Step 2: Automated Testing (type: "auto") 
Use recorded actions to generate AI-powered test cases and execute them.

---

## STEP 1: Manual Recording

### PowerShell Command:
```powershell
$manualTest = @{
  url = "https://google.com"
  description = "Record user interactions on Google homepage"
  type = "manual"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3001/api/tests" -Method POST -ContentType "application/json" -Body $manualTest
```

### Expected Behavior:
✅ Chrome browser opens to google.com
✅ Firefox browser opens to google.com  
✅ Edge browser opens to google.com
✅ User can interact with any browser (search, click, type)
✅ Actions are recorded and saved to database in real-time
✅ Console shows: "📍 Recorded click...", "📝 Recorded input..."
✅ Close any browser window to finish recording

### Response Example:
```json
{
  "success": true,
  "message": "Manual test completed successfully. Recorded 5 actions across all browsers.",
  "data": {
    "recordedActions": [...],
    "actionsByBrowser": {
      "Chrome": [...],
      "Firefox": [...],
      "Edge/Safari": [...]
    },
    "nextStep": {
      "message": "You can now run automated tests using the same URL and description with type 'auto'",
      "payload": {
        "url": "https://google.com",
        "description": "Record user interactions on Google homepage",
        "type": "auto"
      }
    }
  }
}
```

---

## STEP 2: Automated Testing

### PowerShell Command:
```powershell
$autoTest = @{
  url = "https://google.com"
  description = "Execute automated tests based on recorded actions"
  type = "auto"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3001/api/tests" -Method POST -ContentType "application/json" -Body $autoTest
```

### Expected Behavior:
✅ System finds previously recorded actions for the URL
✅ Gemini AI generates proper Playwright test cases from recorded actions
✅ Chrome, Firefox, and Edge browsers open
✅ Generated test cases execute across all browsers
✅ Each test case includes proper Playwright code (page.click(), page.fill(), etc.)
✅ Results show pass/fail status per browser
✅ Cross-browser compatibility analysis provided

### Response Example:
```json
{
  "success": true,
  "message": "Automated test completed successfully. Executed 3 test cases across 3 browsers based on 5 recorded actions.",
  "data": {
    "results": {
      "total": 9,
      "passed": 8,
      "failed": 1
    },
    "resultsByBrowser": {
      "Chrome": [...],
      "Firefox": [...],
      "Edge/Safari": [...]
    },
    "basedOnActions": {
      "count": 5,
      "summary": [
        { "type": "click", "selector": "#search-button", "browser": "Chrome" },
        { "type": "input", "selector": "input[name='q']", "browser": "Chrome" }
      ]
    }
  }
}
```

---

## Additional Endpoints

### Get Recorded Actions for URL:
```powershell
Invoke-RestMethod -Uri "http://localhost:3001/api/tests/actions?url=https://google.com" -Method GET
```

### Get All Tests:
```powershell
Invoke-RestMethod -Uri "http://localhost:3001/api/tests" -Method GET
```

---

## Error Scenarios

### No Recorded Actions Found:
If you try to run automated testing without first recording manual actions:

```json
{
  "success": false,
  "message": "No manual actions found for this URL. Please run manual testing first.",
  "suggestion": {
    "message": "Run manual testing first to record user interactions",
    "payload": {
      "url": "https://google.com",
      "description": "Record interactions first",
      "type": "manual"
    }
  }
}
```

---

## Complete Workflow Example

### 1. Record Actions:
```powershell
# Step 1: Record manual actions
$manual = @{
  url = "https://example.com/login"
  description = "Test login functionality with username and password"
  type = "manual"
} | ConvertTo-Json

$result1 = Invoke-RestMethod -Uri "http://localhost:3001/api/tests" -Method POST -ContentType "application/json" -Body $manual
Write-Host "Recorded $($result1.data.recordedActions.Length) actions"
```

### 2. Execute Automated Tests:
```powershell
# Step 2: Run automated tests based on recorded actions
$auto = @{
  url = "https://example.com/login"
  description = "Execute automated login tests based on recorded user actions"
  type = "auto"
} | ConvertTo-Json

$result2 = Invoke-RestMethod -Uri "http://localhost:3001/api/tests" -Method POST -ContentType "application/json" -Body $auto
Write-Host "Executed tests across $($result2.data.browsersUsed.Length) browsers"
Write-Host "Results: $($result2.data.results.passed) passed, $($result2.data.results.failed) failed"
```

### 3. View Recorded Actions:
```powershell
# Check what actions were recorded
$actions = Invoke-RestMethod -Uri "http://localhost:3001/api/tests/actions?url=https://example.com/login" -Method GET
Write-Host "Total recorded actions: $($actions.data.totalActions)"
```

---

## Key Features

✅ **Real-time Database Storage**: Actions saved immediately during recording
✅ **Cross-Browser Recording**: Capture actions from any browser window
✅ **AI-Powered Test Generation**: Gemini creates proper Playwright test cases
✅ **Two-Step Workflow**: Manual recording → Automated execution
✅ **Proper Playwright Syntax**: Generated code uses page.click(), page.fill(), etc.
✅ **Cross-Browser Execution**: Tests run across Chrome, Firefox, Edge
✅ **Comprehensive Results**: Browser-specific pass/fail analysis
✅ **Action Validation**: System ensures recorded actions exist before automation

This workflow ensures that automated tests are based on real user interactions, making them more reliable and realistic!
