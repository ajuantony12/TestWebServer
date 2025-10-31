# Viser Autotune Web Server

Advanced Node.js web server with REST API support for executing scripts, handling file uploads, and managing auto-tune workflows.

## Features

- 🚀 **Workflow Management**: Execute build, test, and patcher workflows via REST API
- � **Workflow Orchestration**: Server-side chaining of workflow requests with internal HTTP calls
- �📁 **File Upload Support**: Upload log files for test analysis with validation
- 🔄 **Environment Variables**: Built-in support for AUTO_TUNESTAGE, AUTO_TUNER_ATTEMPT_COUNT, and AUTO_TUNESTATUS
- 📋 **Advanced Logging**: Automatic execution logging with timestamp and structured output
- 🔒 **Security**: Helmet.js security, CORS support, file type validation
- 📊 **Test File Management**: Upload, view, and manage test log files
- 🎯 **Branch Validation**: Automatic branch existence checking
- ⚡ **Real-time**: Live script output streaming and execution monitoring
- 🤖 **Intelligent Automation**: Automatic next-action detection and execution from script outputs

## Quick Start

### 1. Install Dependencies

```bash
cd webserver
npm install
```

**Dependencies:**
- `express`: Web framework
- `multer`: File upload handling
- `cors`: Cross-origin resource sharing
- `helmet`: Security headers
- `body-parser`: Request parsing
- `fs-extra`: Enhanced file system operations
- `axios`: HTTP client for internal workflow requests

### 2. Start Server

```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

Server will start on `http://localhost:3000` locally, and accept external connections on `http://[SERVER_IP]:3000`

## API Endpoints

### Health Check
```bash
GET /
```
Returns server status, environment information, and AUTO_TUNESTAGE value.

### Build Workflow
```bash
POST /workflow/build
Content-Type: application/json

{
  "branch": "main",
  "recfgReq": "true", 
  "config": "5"
}
```

### Patcher Workflow  
```bash
POST /workflow/patcher
Content-Type: application/json

{
  "branch": "main",
  "recfgReq": "true",
  "config": "5" 
}
```

### Test Workflow (with file upload support and auto-chaining)
```bash
POST /workflow/test
Content-Type: multipart/form-data

logfile: [optional log file upload]
branch: "main"
currentCfg: "1"
expected: "4000"
token: "github_token_here"
```

**Note**: The test workflow now automatically triggers follow-up actions:
- If test results match expected range → triggers `/workflow/patcher`
- If test results need adjustment → triggers `/workflow/build` with new config

### Execution Logs
```bash
GET /logs                    # List all execution logs
GET /logs/:filename          # Get specific log content
```

### Test File Management
```bash
GET /test-files              # List uploaded test files
GET /test-files/:filename    # Get specific test file content
```

## Usage Examples

### Build Workflow
```bash
curl -X POST http://localhost:3000/workflow/build \
  -H "Content-Type: application/json" \
  -d '{
    "branch": "main",
    "recfgReq": "true",
    "config": "5"
  }'
```

### Patcher Workflow
```bash
curl -X POST http://localhost:3000/workflow/patcher \
  -H "Content-Type: application/json" \
  -d '{
    "branch": "main", 
    "recfgReq": "true",
    "config": "5"
  }'
```

### Test Workflow with File Upload
```bash
curl -X POST http://localhost:3000/workflow/test \
  -F "logfile=@test_results.log" \
  -F "branch=main" \
  -F "currentCfg=1" \
  -F "expected=4000" \
  -F "token=your_github_token"
```

### Test Workflow without File Upload
```bash
curl -X POST http://localhost:3000/workflow/test \
  -H "Content-Type: application/json" \
  -d '{
    "branch": "main",
    "currentCfg": "1",
    "expected": "4000", 
    "token": "your_github_token"
  }'
```

### Get Server Status with Environment Info
```bash
curl http://localhost:3000/
```

### List Test Files
```bash
curl http://localhost:3000/test-files
```

## Workflow Orchestration

The server now includes intelligent workflow chaining capabilities:

### Automatic Next-Action Detection
- Test scripts can output structured JSON to indicate next required actions
- Server parses script output for `=== NEXT_ACTION_START ===` markers
- Automatically triggers subsequent workflow steps based on script results

### Supported Workflow Chains
1. **Test → Patcher**: When test results match expected range
2. **Test → Build**: When test results need configuration adjustment

### Internal HTTP Client
- Uses axios for reliable internal HTTP requests
- Configurable delays between chained requests
- Comprehensive error handling and logging
- Non-blocking asynchronous execution

### Example Workflow Chain Response
```json
{
  "success": true,
  "message": "Test workflow completed",
  "nextAction": "patcher",
  "result": {...}
}
```

## External Machine Access

The web server is configured to accept connections from external machines:

### Server Setup
1. Start the server: `npm start`
2. Note the server's IP address
3. Ensure firewall allows port 3000 (or your configured port)

### Client Access
1. Open web browser on external machine
2. Navigate to: `http://[SERVER_IP]:3000`
3. Use the "Server Configuration" section to connect:
   - Enter the server IP address
   - Enter port (default: 3000)
   - Click "Connect to Server"

### API Access from External Machines
```bash
# Replace [SERVER_IP] with actual server IP address
curl -X POST http://[SERVER_IP]:3000/workflow/build \
  -H "Content-Type: application/json" \
  -d '{"branch": "main", "recfgReq": "true", "config": "5"}'
```

## File Structure

```
webserver/
├── package.json          # Dependencies and scripts
├── server.js            # Main server file
├── install.sh           # Installation script
├── public/              # Static web interface
│   └── index.html       # Web UI for workflows
├── test/               # Uploaded test files directory
├── scripts/            # Script storage directory  
├── logs/              # Execution logs directory
└── README.md          # This file
```

## Environment Variables

### Server Configuration
- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment (development/production)

### Auto-Tune Variables (monitored by server)
- `AUTO_TUNESTAGE`: Current auto-tune stage (default: 0)
- `AUTO_TUNER_ATTEMPT_COUNT`: Number of tune attempts (default: 0)
- `AUTO_TUNESTATUS`: Auto-tune status (default: 'FALSE')

## Security Notes

- File uploads are limited to 100MB
- Script paths are validated to prevent directory traversal
- Helmet.js provides security headers
- CORS is enabled for cross-origin requests

## Integration with Existing Workflow

The server integrates with your existing workFlowServer scripts:

- **Build**: Calls `../workFlowServer/build.sh` with repo path, reconfigure flag, config, and endpoint
- **Patcher**: Calls `../workFlowServer/patcher.sh` with repo path, reconfigure flag, and config
- **Test**: Calls `../workFlowServer/testResults.py` with branch validation and log analysis
- **Environment**: Monitors AUTO_TUNESTAGE, AUTO_TUNER_ATTEMPT_COUNT, and AUTO_TUNESTATUS variables

## Key Features

### Branch Validation
- Automatically validates branch existence before workflow execution
- Prevents workflow failures due to invalid branch names

### File Upload Management  
- Secure upload of log files for test analysis
- File type validation (only .log and .txt files)
- Timestamp-based file naming to prevent conflicts
- 50MB file size limit

### Environment Variable Monitoring
- Real-time access to auto-tune environment variables
- Helper functions for safe variable access with defaults
- Status reporting via health check endpoint

## Error Handling

All endpoints return standardized JSON responses:

```json
// Success
{
  "success": true,
  "message": "Operation completed",
  "result": {...}
}

// Error
{
  "success": false,
  "error": "Error description",
  "details": {...}
}
```

## Logging

Execution logs are automatically saved in the `logs/` directory with timestamps and full output capture.

## Development

```bash
# Install development dependencies
npm install

# Start with auto-reload
npm run dev

# The server will restart automatically when files change
```