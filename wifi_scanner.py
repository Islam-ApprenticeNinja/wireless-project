import subprocess
import re

def scan_wifi():
    """
    Scans for available Wi-Fi networks using the Windows 'netsh' command.
    Returns a list of dictionaries containing network details.
    """
    networks = []
    try:
        # Execute the netsh command to show networks
        # mode=bssid is important to see separate entries for same SSID on different channels/BSSIDs
        result = subprocess.run(['netsh', 'wlan', 'show', 'networks', 'mode=bssid'], capture_output=True, text=True, encoding='utf-8', errors='ignore')
        
        if result.returncode != 0:
            return [{"ssid": "Error", "details": "Failed to execute scan command."}]

        output = result.stdout
        
        # Parse the output
        # The output format of netsh wlan show networks mode=bssid is hierarchical.
        # We need to parse SSID, then the associated BSSIDs.
        
        current_ssid = None
        current_network = {}
        
        lines = output.split('\n')
        for line in lines:
            line = line.strip()
            if not line:
                continue
                
            if line.startswith("SSID"):
                # New network block
                parts = line.split(":", 1)
                if len(parts) == 2:
                    ssid_num_part = parts[0].strip() # e.g., "SSID 1"
                    ssid_name = parts[1].strip()
                    
                    # If we were processing a network, save it (though we might want to save per BSSID for "detailed info")
                    # For simplicity in this app, let's group by SSID but keep the "best" signal or list details.
                    # Actually, the user asked for "detailed info on their profiles".
                    # Let's create a new object for each SSID found.
                    
                    current_ssid = ssid_name
                    current_network = {
                        "ssid": current_ssid,
                        "authentication": "Unknown",
                        "encryption": "Unknown",
                        "signal": "0%",
                        "radio_type": "Unknown",
                        "channel": "Unknown",
                        "bssid": "Unknown"
                    }
                    networks.append(current_network)
            
            elif line.startswith("Network type"):
                if current_network:
                    current_network["network_type"] = line.split(":", 1)[1].strip()
            elif line.startswith("Authentication"):
                if current_network:
                    current_network["authentication"] = line.split(":", 1)[1].strip()
            elif line.startswith("Encryption"):
                if current_network:
                    current_network["encryption"] = line.split(":", 1)[1].strip()
            elif line.startswith("BSSID"):
                # Specific Access Point details
                # If an SSID has multiple BSSIDs, netsh lists them under the same SSID.
                # For this app, let's just take the first BSSID's details or the one with best signal if we were parsing all.
                # Current logic: The last BSSID seen will overwrite signal/channel info for the SSID object.
                # To be more detailed, we could create separate entries for each BSSID, but that might clutter the UI.
                # Let's stick to updating the current_network with the latest BSSID info found for it.
                if current_network:
                    current_network["bssid"] = line.split(":", 1)[1].strip()
            elif line.startswith("Signal"):
                if current_network:
                    current_network["signal"] = line.split(":", 1)[1].strip()
            elif line.startswith("Radio type"):
                if current_network:
                    current_network["radio_type"] = line.split(":", 1)[1].strip()
            elif line.startswith("Channel"):
                if current_network:
                    current_network["channel"] = line.split(":", 1)[1].strip()

    except Exception as e:
        return [{"ssid": "Error", "details": str(e)}]

    return networks

if __name__ == "__main__":
    # Test the scanner
    results = scan_wifi()
    import json
    print(json.dumps(results, indent=2))
