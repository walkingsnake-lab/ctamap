// The frame's WiFi, used to set the clock and to serve the control page. Copy this file to secrets.h
// (same folder) and fill it in. secrets.h is never committed (.gitignore).
// Without it the build has no WiFi: the visualizers run, the clock stays off.

#pragma once

#define WIFI_SSID "home-network"
#define WIFI_PASS "password"

// The time zone, as a POSIX TZ string. Chicago:
#define TZ_POSIX "CST6CDT,M3.2.0,M11.1.0"
