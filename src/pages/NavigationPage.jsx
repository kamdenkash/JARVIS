import { Button, ButtonRail, InputTextView, ScrollView, TextColor, TextStyle } from '@wearables-ui-toolkit/mrbd'
import Text from '../components/Text.jsx'

export default function NavigationPage({
  location,
  locationStatus,
  locationWatchRef,
  compassStatus,
  compassActive,
  startLocation,
  startCompass,
  stopNavigationSensors,
  weather,
  weatherStatus,
  destinationQuery,
  setDestinationQuery,
  searchDestinations,
  destinationStatus,
  destinations,
  getDirections,
  route,
  routeStepIndex,
}) {
  return (
    <div className="page-shell">
      <ScrollView insetForHeader ariaLabel="JARVIS live navigation">
        <section className="page-content">
        <Text as="h1" style={TextStyle.HEADING1} color={TextColor.ACCENT}>NAVIGATION</Text>
        <div className="status-callout" role="status" aria-live="polite">
          <Text>{locationStatus}</Text>
          {location && <Text>LIVE GPS · {location.coords.latitude.toFixed(6)}, {location.coords.longitude.toFixed(6)} · ±{Math.round(location.coords.accuracy)} m</Text>}
        </div>
        <Text>Compass · {compassStatus}</Text>
        <div className="weather-block">
          <Text style={TextStyle.HEADING2} color={TextColor.ACCENT} as="h2">LIVE WEATHER</Text>
          {weather
            ? <>
                <Text>{weather.description} · {weather.temperature}°</Text>
                <Text>Feels like {weather.feelsLike}° · humidity {weather.humidity}%</Text>
                <Text>Wind {weather.wind}</Text>
              </>
            : <Text>{weatherStatus}</Text>}
          {weather && <Text color={TextColor.SECONDARY}>Updated {weather.time} · Open-Meteo</Text>}
        </div>
        <div className="destination-search">
          <Text style={TextStyle.HEADING2} color={TextColor.ACCENT} as="h2">DESTINATION</Text>
          <InputTextView
            text={destinationQuery}
            hint="Search a place"
            onTextChange={setDestinationQuery}
            inputProps={{ 'aria-label': 'Destination search', maxLength: 160 }}
          />
          <Text color={TextColor.SECONDARY}>{destinationStatus}</Text>
        </div>
        {route && (
          <div className="route-block">
            <Text style={TextStyle.HEADING2} color={TextColor.ACCENT} as="h2">WALKING ROUTE · {route.destination}</Text>
            <Text>{route.distance} · {route.duration}</Text>
            <Text style={TextStyle.BODY1_EMPHASIZED}>
              NEXT · {route.steps[Math.min(routeStepIndex, route.steps.length - 1)]?.instruction}
            </Text>
            <Text color={TextColor.SECONDARY}>Step advances at its GPS turn point. Follow local signs and use safe pedestrian routes.</Text>
            <ol className="directions-list">
              {route.steps.map((step, index) => (
                <li
                  key={`${index}-${step.instruction}`}
                  className={index === routeStepIndex ? 'current-step' : undefined}
                  aria-current={index === routeStepIndex ? 'step' : undefined}
                >
                  <Text>{index + 1}. {step.instruction} · {step.distance}</Text>
                </li>
              ))}
            </ol>
          </div>
        )}
        <Text color={TextColor.SECONDARY}>Sensors stop when this screen is left or the app is hidden.</Text>
        <Text color={TextColor.SECONDARY}>Google Maps provides directions. Open-Meteo provides weather.</Text>
        </section>
      </ScrollView>
      <div className="action-dock">
        <ButtonRail>
          <Button title="Enable live location" onClick={startLocation} disabled={locationWatchRef.current !== null} />
          <Button title="Start compass" onClick={() => void startCompass()} disabled={compassActive} />
          <Button title="Stop sensors" onClick={stopNavigationSensors} />
          <Button title="Search destinations" onClick={() => void searchDestinations()} />
          {destinations.map((destination) => (
            <Button
              key={destination.placeId}
              title={`Walk to ${destination.text}`}
              onClick={() => void getDirections(destination)}
            />
          ))}
        </ButtonRail>
      </div>
    </div>
  )
}
