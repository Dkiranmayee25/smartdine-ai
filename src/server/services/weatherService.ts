export interface WeatherInfo {
  temperature: number; // Celsius
  apparentTemperature: number; // "feels like"
  precipitation: number; // mm
  precipitationProbability: number; // 0-100%
  weatherCode: number; // WMO code
  humidity: number; // %
  isRaining: boolean;
  rainExpectedSoon: boolean; // Rain starting within 1 hour
  condition:
    | 'rain'
    | 'thunderstorm'
    | 'cold'
    | 'hot'
    | 'hot_humid'
    | 'pleasant_clear'
    | 'clear';
  summary: string;
  cachedAt: number;
}

export interface FoodMoodMapping {
  moodTitle: string;
  recommendedDishes: string[];
  recommendedCuisines: string[];
  ambienceFilters?: string[];
  tone: 'cozy' | 'refreshing' | 'comfort' | 'celebratory' | 'safe';
  headlineHook: string;
}

interface CacheEntry {
  weather: WeatherInfo;
  expiresAt: number;
}

export class WeatherService {
  private cache: Map<string, CacheEntry> = new Map();
  private mockWeather: WeatherInfo | null = null;
  private shouldSimulateFailure: boolean = false;

  /**
   * Generates a spatial grid key (~5.5 km resolution) to aggregate nearby queries.
   */
  private getGridKey(lat: number, lng: number): string {
    const gridLat = Math.round(lat * 20) / 20;
    const gridLng = Math.round(lng * 20) / 20;
    return `${gridLat.toFixed(2)},${gridLng.toFixed(2)}`;
  }

  /**
   * For automated testing: override current weather.
   */
  public setMockWeather(mock: WeatherInfo | null): void {
    this.mockWeather = mock;
  }

  /**
   * For automated testing: simulate weather API failure.
   */
  public setSimulateFailure(fail: boolean): void {
    this.shouldSimulateFailure = fail;
  }

  /**
   * Fetches weather information from Open-Meteo (free, no API key).
   * Caches per ~5 km grid cell for 20 minutes.
   * Fails gracefully if network/API is unavailable.
   */
  public async getWeather(lat: number, lng: number): Promise<WeatherInfo | null> {
    if (this.shouldSimulateFailure) {
      return null;
    }

    if (this.mockWeather) {
      return this.mockWeather;
    }

    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
      return null;
    }

    const key = this.getGridKey(lat, lng);
    const now = Date.now();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.weather;
    }

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,apparent_temperature,precipitation,weather_code,relative_humidity_2m&hourly=precipitation_probability&forecast_hours=3`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'SmartDineAI/2.0' }
      });
      clearTimeout(timeout);

      if (!res.ok) {
        return null;
      }

      const data = await res.json();
      if (!data || !data.current) {
        return null;
      }

      const temp = Number(data.current.temperature_2m) || 24;
      const apparentTemp = Number(data.current.apparent_temperature) || temp;
      const precip = Number(data.current.precipitation) || 0;
      const weatherCode = Number(data.current.weather_code) || 0;
      const humidity = Number(data.current.relative_humidity_2m) || 50;

      // Check rain probability in next 1-2 hours from hourly array
      const hourlyProb = Array.isArray(data.hourly?.precipitation_probability)
        ? data.hourly.precipitation_probability
        : [];
      const rainProbability = hourlyProb.length > 0 ? Number(hourlyProb[0]) || 0 : 0;
      const nextHourProb = hourlyProb.length > 1 ? Number(hourlyProb[1]) || 0 : rainProbability;

      const isThunderstorm = [95, 96, 99].includes(weatherCode);
      const isRaining =
        isThunderstorm ||
        [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode) ||
        precip > 0.1 ||
        rainProbability >= 65;

      const rainExpectedSoon = !isRaining && (nextHourProb >= 65 || (hourlyProb.length > 2 && hourlyProb[2] >= 75));

      let condition: WeatherInfo['condition'] = 'clear';
      let summary = 'Pleasant weather';

      if (isThunderstorm) {
        condition = 'thunderstorm';
        summary = 'Thunderstorms in area';
      } else if (isRaining) {
        condition = 'rain';
        summary = 'Rain & drizzle';
      } else if (temp < 18) {
        condition = 'cold';
        summary = `Chilly ${Math.round(temp)}°C`;
      } else if (temp > 34) {
        condition = 'hot';
        summary = `Hot ${Math.round(temp)}°C`;
      } else if (temp > 28 && humidity > 70) {
        condition = 'hot_humid';
        summary = `Warm & humid (${humidity}%)`;
      } else if (temp >= 22 && temp <= 30 && !isRaining) {
        condition = 'pleasant_clear';
        summary = `Clear & breezy (${Math.round(temp)}°C)`;
      } else {
        condition = 'clear';
        summary = `${Math.round(temp)}°C clear`;
      }

      const weather: WeatherInfo = {
        temperature: Math.round(temp * 10) / 10,
        apparentTemperature: Math.round(apparentTemp * 10) / 10,
        precipitation: precip,
        precipitationProbability: rainProbability,
        weatherCode,
        humidity,
        isRaining,
        rainExpectedSoon,
        condition,
        summary,
        cachedAt: now
      };

      // Cache for 20 minutes (20 * 60 * 1000)
      this.cache.set(key, {
        weather,
        expiresAt: now + 20 * 60 * 1000
      });

      return weather;
    } catch {
      // Graceful fallback: return null on network timeout/failure
      return null;
    }
  }

  /**
   * Maps weather conditions to dining moods and craving recommendations.
   * Note: Weather suggestions adjust dish priority, never violating user dietary restrictions.
   */
  public mapWeatherToFoodMood(
    weather: WeatherInfo | null,
    hour: number = 13,
    isWeekend: boolean = false
  ): FoodMoodMapping {
    if (!weather) {
      return {
        moodTitle: 'Daily Craving',
        recommendedDishes: [],
        recommendedCuisines: [],
        tone: 'comfort',
        headlineHook: 'Time to eat!'
      };
    }

    if (weather.condition === 'thunderstorm') {
      return {
        moodTitle: 'Stormy Weather Comfort',
        recommendedDishes: ['Hot Soup', 'Masala Chai', 'Pakoras', 'Warm Khichdi', 'Hot Coffee', 'Dum Biryani'],
        recommendedCuisines: ['North Indian', 'Cafe', 'Street Food'],
        tone: 'safe',
        headlineHook: 'Staying cozy indoors? Hot comfort food is just around the corner.'
      };
    }

    if (weather.condition === 'rain' || weather.isRaining) {
      return {
        moodTitle: 'Rainy Day Delights',
        recommendedDishes: ['Pakoras', 'Onion Bhajji', 'Masala Chai', 'Hot Soup', 'Maggi', 'Hot Filter Coffee', 'Dum Biryani', 'Momos'],
        recommendedCuisines: ['Cafe', 'Street Food', 'North Indian', 'Tibetan'],
        tone: 'cozy',
        headlineHook: 'Rainy day outside = hot snacks and steaming drinks!'
      };
    }

    if (weather.condition === 'cold' || weather.temperature < 18) {
      return {
        moodTitle: 'Warm Winter Comfort',
        recommendedDishes: ['Hot Chocolate', 'Tomato Soup', 'Tandoori Platters', 'Nihari', 'Thukpa', 'Sizzlers', 'Filter Coffee'],
        recommendedCuisines: ['North Indian', 'Continental', 'Tibetan', 'Cafe'],
        tone: 'cozy',
        headlineHook: `Brrr, chilly ${Math.round(weather.temperature)}°C! Warm up with sizzling hot favorites.`
      };
    }

    if (weather.condition === 'hot' || weather.temperature > 34) {
      return {
        moodTitle: 'Beat The Heat',
        recommendedDishes: ['Mango Lassi', 'Cold Coffee', 'Gelato', 'Chilled Frappe', 'Fresh Lime Soda', 'Caesar Salad', 'Cold Mezze', 'Acai Bowl'],
        recommendedCuisines: ['Beverages', 'Desserts', 'Healthy', 'Mediterranean', 'Cafe'],
        tone: 'refreshing',
        headlineHook: `Sizzling ${Math.round(weather.temperature)}°C outside! Cool down with chilled treats and refreshing bowls.`
      };
    }

    if (weather.condition === 'hot_humid') {
      return {
        moodTitle: 'Cool Down & Unwind',
        recommendedDishes: ['Chilled Milkshakes', 'Kulfi Falooda', 'Belgian Waffles with Ice Cream', 'Iced Matcha', 'Sushi Platters'],
        recommendedCuisines: ['Desserts', 'Pan-Asian', 'Japanese', 'Beverages'],
        ambienceFilters: ['Rooftop', 'Air Conditioned', 'Cozy'],
        tone: 'refreshing',
        headlineHook: 'Warm and humid evening? Escape to a cool, breezy spot with chilled desserts.'
      };
    }

    // Pleasant clear weather (22 - 30 °C)
    if (hour >= 18 && weather.temperature >= 20 && weather.temperature <= 30) {
      return {
        moodTitle: 'Pleasant Evening Vibes',
        recommendedDishes: ['Barbecue Grills', 'Woodfired Pizza', 'Tapas', 'Kebabs', 'Mocktails', 'Pasta'],
        recommendedCuisines: ['Continental', 'Italian', 'Barbecue', 'Mughlai'],
        ambienceFilters: ['Rooftop', 'Outdoor Seating', 'Lakeside'],
        tone: 'celebratory',
        headlineHook: `Lovely ${Math.round(weather.temperature)}°C evening! Perfect for outdoor rooftop dining and grills.`
      };
    }

    if (isWeekend && weather.temperature >= 20 && weather.temperature <= 32) {
      return {
        moodTitle: 'Weekend Outing',
        recommendedDishes: ['Brunch Platters', 'Artisanal Pizza', 'Craft Burgers', 'Dosa Platters', 'Smoothie Bowls'],
        recommendedCuisines: ['Continental', 'Cafe', 'South Indian', 'Italian'],
        tone: 'celebratory',
        headlineHook: 'Gorgeous weekend weather! How about a relaxed outing or brunch nearby?'
      };
    }

    return {
      moodTitle: 'Daily Craving',
      recommendedDishes: [],
      recommendedCuisines: [],
      tone: 'comfort',
      headlineHook: 'Great food spots open near you right now.'
    };
  }
}

export const weatherService = new WeatherService();
