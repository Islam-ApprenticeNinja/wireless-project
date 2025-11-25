from flask import Flask, render_template, jsonify
from wifi_scanner import scan_wifi
from bluetooth_scanner import scan_bluetooth

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/scan/wifi')
def scan_wifi_route():
    networks = scan_wifi()
    return jsonify(networks)

@app.route('/api/scan/bluetooth')
def scan_bluetooth_route():
    devices = scan_bluetooth()
    return jsonify(devices)

# Legacy route for backward compatibility if needed, or redirect
@app.route('/api/scan')
def scan():
    return scan_wifi_route()

import webbrowser
from threading import Timer

# ... existing imports ...

# ... existing routes ...

def open_browser():
    webbrowser.open_new('http://127.0.0.1:5000/')

if __name__ == '__main__':
    Timer(1, open_browser).start()
    app.run(debug=True, host='0.0.0.0', port=5000)
