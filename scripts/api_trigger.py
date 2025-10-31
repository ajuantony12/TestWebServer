#!/usr/bin/env python3
"""
Script: api_trigger.py
Description: Python script to trigger web APIs with file input support
Usage: python api_trigger.py <api_url> <file_path> [method] [additional_data]
Example: python api_trigger.py http://localhost:3000/upload /path/to/file.txt POST '{"key":"value"}'
"""

import requests
import json
import sys
import os
from pathlib import Path

def print_usage():
    """Print usage information"""
    print("Usage: python api_trigger.py <api_url> <file_path> [method] [additional_data]")
    print("")
    print("Arguments:")
    print("  api_url: The web API endpoint URL")
    print("  file_path: Path to the file to upload/send")
    print("  method: HTTP method (GET, POST, PUT, PATCH) - default: POST")
    print("  additional_data: Additional JSON data to send - optional")
    print("")
    print("Examples:")
    print("  # Simple file upload")
    print("  python api_trigger.py http://localhost:3000/upload /path/to/file.txt")
    print("")
    print("  # File upload with PUT method")
    print("  python api_trigger.py http://localhost:3000/update /path/to/data.json PUT")
    print("")
    print("  # File upload with additional data")
    print('  python api_trigger.py http://localhost:3000/process /path/to/file.txt POST \'{"branch":"R2544","config":5}\'')
    print("")
    print("  # Send file content as JSON data")
    print("  python api_trigger.py http://localhost:3000/analyze /path/to/log.txt POST")

def validate_file(file_path):
    """Validate that the file exists and is readable"""
    if not os.path.exists(file_path):
        print(f"❌ Error: File not found: {file_path}")
        return False
    
    if not os.path.isfile(file_path):
        print(f"❌ Error: Path is not a file: {file_path}")
        return False
    
    if not os.access(file_path, os.R_OK):
        print(f"❌ Error: File is not readable: {file_path}")
        return False
    
    return True

def send_file_upload(api_url, file_path, method="POST", additional_data=None):
    """Send file as multipart/form-data upload"""
    try:
        with open(file_path, 'rb') as file:
            files = {'file': (os.path.basename(file_path), file)}
            
            data = {}
            if additional_data:
                try:
                    data = json.loads(additional_data)
                except json.JSONDecodeError:
                    print(f"⚠️ Warning: Invalid JSON in additional_data, sending as string")
                    data = {'additional_data': additional_data}
            
            print(f"📤 Uploading file: {os.path.basename(file_path)}")
            print(f"📡 Target URL: {api_url}")
            print(f"🔧 Method: {method}")
            
            response = requests.request(method, api_url, files=files, data=data)
            
            return response
            
    except Exception as e:
        print(f"❌ Error uploading file: {e}")
        return None

def send_file_content(api_url, file_path, method="POST", additional_data=None):
    """Send file content as JSON data"""
    try:
        with open(file_path, 'r', encoding='utf-8') as file:
            file_content = file.read()
        
        # Prepare JSON payload
        payload = {
            "filename": os.path.basename(file_path),
            "content": file_content,
            "file_path": file_path
        }
        
        if additional_data:
            try:
                extra_data = json.loads(additional_data)
                payload.update(extra_data)
            except json.JSONDecodeError:
                payload['additional_data'] = additional_data
        
        headers = {
            'Content-Type': 'application/json'
        }
        
        print(f"📤 Sending file content: {os.path.basename(file_path)}")
        print(f"📡 Target URL: {api_url}")
        print(f"🔧 Method: {method}")
        print(f"📄 Content length: {len(file_content)} characters")
        
        response = requests.request(method, api_url, json=payload, headers=headers)
        
        return response
        
    except Exception as e:
        print(f"❌ Error sending file content: {e}")
        return None

def handle_response(response):
    """Handle and display API response"""
    if response is None:
        return False
    
    print(f"\n📊 Response Status: {response.status_code}")
    
    if response.status_code >= 200 and response.status_code < 300:
        print("✅ Request successful!")
    elif response.status_code >= 400 and response.status_code < 500:
        print("❌ Client error!")
    elif response.status_code >= 500:
        print("❌ Server error!")
    
    # Try to parse JSON response
    try:
        json_response = response.json()
        print("📋 Response Body (JSON):")
        print(json.dumps(json_response, indent=2))
    except:
        # If not JSON, show as text
        if response.text:
            print("📋 Response Body (Text):")
            print(response.text[:1000])  # Limit to first 1000 chars
            if len(response.text) > 1000:
                print("... (truncated)")
    
    # Show response headers if verbose
    print("\n📨 Response Headers:")
    for key, value in response.headers.items():
        print(f"  {key}: {value}")
    
    return response.status_code >= 200 and response.status_code < 300

def main():
    """Main function"""
    if len(sys.argv) < 3:
        print("❌ Error: Insufficient arguments")
        print_usage()
        sys.exit(1)
    
    api_url = sys.argv[1]
    file_path = sys.argv[2]
    method = sys.argv[3].upper() if len(sys.argv) > 3 else "POST"
    additional_data = sys.argv[4] if len(sys.argv) > 4 else None
    
    print("🚀 API Trigger Script")
    print("=" * 50)
    
    # Validate inputs
    if not validate_file(file_path):
        sys.exit(1)
    
    if method not in ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']:
        print(f"❌ Error: Unsupported HTTP method: {method}")
        print("Supported methods: GET, POST, PUT, PATCH, DELETE")
        sys.exit(1)
    
    # Determine file type and sending method
    file_ext = Path(file_path).suffix.lower()
    
    # For binary files or explicit upload endpoints, use multipart upload
    if '/upload' in api_url.lower() or file_ext in ['.zip', '.tar', '.gz', '.exe', '.bin', '.elf']:
        print("🔧 Using multipart/form-data upload method")
        response = send_file_upload(api_url, file_path, method, additional_data)
    else:
        print("🔧 Using JSON content method")
        response = send_file_content(api_url, file_path, method, additional_data)
    
    # Handle response
    success = handle_response(response)
    
    if success:
        print("\n🎉 API request completed successfully!")
        sys.exit(0)
    else:
        print("\n❌ API request failed!")
        sys.exit(1)

if __name__ == "__main__":
    main()