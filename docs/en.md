# Fingrid / Datahub Finland

Hourly electricity consumption of Finnish metering points, read from the Fingrid Open Data service (Datahub metering data).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Fingrid / Datahub Finland** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Create a free account on the [Fingrid Open Data portal](https://data.fingrid.fi/en/instructions), subscribe to the API and copy your API key. In the **Configuration** tab of the integration, fill in:

- **API key**: your Fingrid key (stored as a secret, sent only to Fingrid);
- **Dataset number**: `358` by default, the hourly consumption by customer type; any other hourly consumption dataset works;
- **Refresh interval**: one hour by default (the data changes about once a day).

Use **Test the Fingrid connection** to check the key.

## Usage

Open the **Discovery** tab and add the **Fingrid consumption** device. It has two features, in kWh: the consumption of the **last published hour** and of the **24 hours** ending there. Fingrid publishes with a delay of about four days: each value is dated with its own hour, so the history charts are accurate.

## Scenes and dashboards

- **Triggers**: _New consumption data_ (a more recent hour was published; variables: consumption in kWh and start of the hour) and _Fingrid unreachable_ (invalid key, quota, network; fired once per outage; variable: the error).
- **Action**: _Refresh the consumption_ reads Fingrid now and returns the last hour and the last 24 hours (kWh) to the following actions.
- **Widget**: _Finnish consumption_ shows both values live, the connection status, the time of the latest data and a refresh button.

## Limits

The Open Data service publishes **aggregate** data (by customer type, user group...), not the readings of your own meter: individual metering points stay in the Datahub customer portal, which has no public API. When a dataset returns several rows per hour, they are summed. Fingrid allows one request every two seconds and 10,000 per day per key. Available in Finland only.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-fingrid-datahub-finland/issues).
