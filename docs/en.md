# Microsoft Mediaroom

Control Mediaroom TV set-top boxes from Gladys: power, channel, remote-control keys and playback status. Everything stays on your local network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Microsoft Mediaroom** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the fixed IPv4 address of each set-top box in **Set-top boxes** (comma-separated). The **Search for set-top boxes** button listens for 15 seconds to the boxes announcing themselves and lists their addresses.

Control uses TCP port 8082 of the box. The status (power, playback) comes from the multicast messages the boxes send (239.255.255.250, UDP 8082): they must reach the container, so run it on the host network if the status stays unknown. Control works without them.

## Usage

Go to **Integrations > Microsoft Mediaroom > Discovery** and add the boxes. Each box has: **Power**, **Channel** (0-999), a read-only **Playback status** (standby, live, recorded, timeshift, stopped) and one button per remote key (arrows, OK, back, menu, guide, info, channel and volume, play/pause, stop, rewind, forward, record). The Mediaroom remote has a single power key: the integration only sends it when the known state differs.

## Scenes and dashboards

- **Trigger** _Playback status changed_: fires when a box changes status, with filters on the box and the new status, and the variables `state` and `previous`.
- **Actions** _Press a remote key_, _Tune a channel_, _Switch a set-top box on or off_.
- **Widget** _Set-top boxes_: status of each box and a power button.

## Help

Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-microsoft-mediaroom/issues).
