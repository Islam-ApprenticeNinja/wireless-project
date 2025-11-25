import asyncio
from bleak import BleakScanner, BleakClient

# Common Manufacturer IDs (subset)
MANUFACTURERS = {
    0x004C: "Apple Inc.",
    0x0006: "Microsoft",
    0x0075: "Samsung Electronics",
    0x00E0: "Google",
    0x012D: "Sony Corporation",
    0x0059: "Nordic Semiconductor",
    0x05AC: "Logitech",
}

async def scan_bluetooth_async():
    """
    Scans for available Bluetooth LE devices using Bleak.
    Returns a list of dictionaries containing device details.
    Attempts to connect to devices with unknown names to resolve them.
    """
    devices_list = []
    try:
        # return_adv=True returns a dict: {address: (device, advertisement_data)}
        devices_dict = await BleakScanner.discover(timeout=5.0, return_adv=True)
        
        for address, (device, adv_data) in devices_dict.items():
            # Name resolution priority: Adv Local Name > Device Name > "Unknown"
            name = adv_data.local_name or device.name or "Unknown Device"
            
            # Parse Manufacturer Data
            manufacturer = "Unknown"
            if adv_data.manufacturer_data:
                for mid, data in adv_data.manufacturer_data.items():
                    vendor = MANUFACTURERS.get(mid, f"ID: 0x{mid:04X}")
                    hex_data = data.hex().upper()
                    manufacturer = f"{vendor} ({hex_data})"
                    break # Just take the first one
            
            # Parse Service UUIDs
            services = []
            if adv_data.service_uuids:
                services = [str(uuid) for uuid in adv_data.service_uuids]
                
            # Construct meaningful details string
            details_parts = []
            if manufacturer != "Unknown":
                details_parts.append(f"Mfr: {manufacturer}")
            if services:
                details_parts.append(f"Services: {len(services)}")
            if hasattr(adv_data, 'tx_power') and adv_data.tx_power is not None:
                details_parts.append(f"Tx Power: {adv_data.tx_power} dBm")
            elif hasattr(adv_data, 'tx_power_level') and adv_data.tx_power_level is not None:
                 details_parts.append(f"Tx Power: {adv_data.tx_power_level} dBm")
                
            details_str = " | ".join(details_parts) if details_parts else "No details available"

            device_info = {
                "name": name,
                "address": address,
                "rssi": adv_data.rssi,
                "details": details_str,
                "device_obj": device # Keep reference for connection
            }
            devices_list.append(device_info)
            
        # Active Resolution for Unknown Devices
        # Limit to top 3 strongest unknown signals to avoid long wait times
        unknown_devices = [d for d in devices_list if d["name"] == "Unknown Device"]
        unknown_devices.sort(key=lambda x: x['rssi'], reverse=True)
        
        for dev in unknown_devices[:3]:
            try:
                # Attempt connection to read Device Name characteristic (0x2A00)
                async with BleakClient(dev["device_obj"], timeout=3.0) as client:
                    if client.is_connected:
                        # Standard UUID for Device Name
                        name_bytes = await client.read_gatt_char("00002a00-0000-1000-8000-00805f9b34fb")
                        resolved_name = name_bytes.decode("utf-8", errors="ignore").strip()
                        if resolved_name:
                            dev["name"] = resolved_name
                            dev["details"] += " | [Active Resolved]"
            except Exception:
                # Connection failed or timeout, just ignore
                pass

        # Cleanup device_obj before returning (not serializable)
        for d in devices_list:
            del d["device_obj"]

        # Sort by signal strength (descending)
        devices_list.sort(key=lambda x: x['rssi'], reverse=True)
        
    except Exception as e:
        return [{"name": "Error", "address": "N/A", "rssi": 0, "details": str(e)}]

    return devices_list

def scan_bluetooth():
    """
    Synchronous wrapper for the async scan function.
    """
    return asyncio.run(scan_bluetooth_async())

if __name__ == "__main__":
    # Test the scanner
    results = scan_bluetooth()
    import json
    print(json.dumps(results, indent=2))
