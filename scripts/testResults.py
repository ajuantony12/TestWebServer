import sys
import subprocess
import re
import os
import json


def output_next_action(action_type, payload):
    """Output the next action for the server to execute."""
    next_action = {
        "next_action": action_type,
        "payload": payload,
        "timestamp": json.dumps({"time": "now"})  # Simple timestamp
    }
    
    print("=== NEXT_ACTION_START ===")
    print(json.dumps(next_action, indent=2))
    print("=== NEXT_ACTION_END ===")


def check_branch_exists(workspace_path, branch_name):
    """Check if a branch exists in the git repository."""
    try:
        # Change to the workspace directory
        original_cwd = os.getcwd()
        os.chdir(workspace_path)
        
        # Run git branch command to list all branches (local and remote)
        result = subprocess.run(['git', 'branch', '-a'], 
                              capture_output=True, text=True, check=True)
        
        # Check if branch exists in the output
        branches = result.stdout.split('\n')
        for branch in branches:
            # Clean up branch name (remove * and whitespace)
            clean_branch = branch.strip().replace('* ', '').replace('remotes/origin/', '')
            if clean_branch == branch_name:
                print(f"✅ Branch '{branch_name}' exists")
                return True
        
        print(f"❌ Branch '{branch_name}' not found")
        return False
        
    except subprocess.CalledProcessError as e:
        print(f"❌ Error checking branch: {e}")
        return False
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        return False
    finally:
        # Return to original directory
        try:
            os.chdir(original_cwd)
        except:
            pass


argvLen = len(sys.argv) - 1
if (argvLen != 6):
    print("Invalid arguments ")
    sys.exit(-1)
WORKSPACE_PATH = sys.argv[1]
RepoName = sys.argv[2]
BRANCH = sys.argv[3]
logfile = sys.argv[4]
currentCfg = int(sys.argv[5])
expected =int(sys.argv[6])


# Check if the branch exists before proceeding
if not check_branch_exists(WORKSPACE_PATH, BRANCH) or BRANCH == "main":
    print(f"❌ Error: Branch '{BRANCH}' does not exist in repository at {WORKSPACE_PATH} or main is not allowesd")
    sys.exit(-1)


def parse_and_average(input_source):
    """Parse SleepPerCycle values and calculate average."""
    values = []
    pattern = r'SleepPerCycle=(\d+)\)'
    
    if isinstance(input_source, str):
        # Input is a filename
        try:
            with open(input_source, 'r') as f:
                lines = f.readlines()
        except FileNotFoundError:
            print(f"File not found: {input_source}")
            return
    else:
        # Input is a list of lines or stdin
        lines = input_source
    
    for line in lines:
        print(line)
        match = re.search(pattern, line.strip())
        if match:
            try:
                value = int(match.group(1))
                values.append(value)
                print(f"Found: SleepPerCycle = {value}")
            except ValueError:
                continue

    average = 0
    
    if values:
        average = sum(values) / len(values)
        print(f"\n--- Results ---")
        print(f"Total values found: {len(values)}")
        print(f"Values: {values}")
        print(f"Average SleepPerCycle: {average:.2f}")
        print(f"Min: {min(values)}, Max: {max(values)}")        
    else:
        print("No SleepPerCycle values found in input!")

    return average



averageSleep = parse_and_average(logfile)
expectedHigh = expected + 500
expectedLow = expected if expected > 500 else expected - 500


#do patch increment if result matches
if (averageSleep < expectedHigh) and (averageSleep > expectedLow):
    print(f"✅ Result matches expected range! Starting patcher.sh...")
    print(f"Average: {averageSleep:.2f}, Expected: {expected} (±500)")

    os.environ['AUTO_TUNER_ATTEMPT_COUNT'] = '0'
    os.environ['AUTO_TUNESTATUS'] = "FALSE"
    
    # Request server to trigger patcher workflow
    try:
        patcher_payload = {
            "repo": RepoName,
            "branch": BRANCH,
            "config": str(currentCfg)
        }
        print(f"Requesting server to trigger patcher with payload: {patcher_payload}")
        output_next_action("patcher", patcher_payload)
        print("✅ Patcher request prepared for server")
    except Exception as e:
        print(f"❌ Error preparing patcher request: {e}")
        os.environ['AUTO_TUNER_ATTEMPT_COUNT'] = '0'
        os.environ['AUTO_TUNESTATUS'] = "FALSE"
        sys.exit(1)
    
    print("🎉 All scripts executed successfully. Exiting.")
    sys.exit(0)
    
else:
    print(f"❌ Result outside expected range. Need to retest with different config.")
    print(f"Average: {averageSleep:.2f}, Expected: {expected} (±500)")
    

    new_cfg = currentCfg
    if (averageSleep < expectedLow):
        new_cfg = currentCfg - 1
        print(f"Average too low, decreasing config: {currentCfg} → {new_cfg}")
    else:
        new_cfg = currentCfg + 1
        print(f"Average too high, increasing config: {currentCfg} → {new_cfg}")
    
    print("📤 Triggering retest workflow...")
    # Request server to trigger build workflow API
    try:
        build_payload = {
            "repo": RepoName,
            "branch": BRANCH,
            "recfgReq": "TRUE", 
            "config": str(new_cfg)
        }
        print(f"Requesting server to trigger build with payload: {build_payload}")
        output_next_action("build", build_payload)
        print("✅ Build workflow request prepared for server")
        
    except Exception as e:
        print(f"❌ Error preparing build workflow request: {e}")
        os.environ['AUTO_TUNER_ATTEMPT_COUNT'] = '0'
        os.environ['AUTO_TUNESTATUS'] = "FALSE"
        sys.exit(1)

    # Increment AUTO_TUNER_ATTEMPT_COUNT environment variable
    attempt_count = int(os.environ.get('AUTO_TUNER_ATTEMPT_COUNT', '0'))
    attempt_count += 1
    os.environ['AUTO_TUNER_ATTEMPT_COUNT'] = str(attempt_count)
    print(f"🔄 Incrementing attempt count: {attempt_count}")

    
    print("🎉 All scripts executed successfully. Exiting.")
    sys.exit(0)