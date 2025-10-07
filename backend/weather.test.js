const request = require('supertest');
const express = require('express');
const axios = require('axios');

jest.mock('axios');
const mockedAxios = axios;

// Mock functions
const mockGetTemperatureCategory = jest.fn();
const mockGetRandomMeme = jest.fn();

const app = express();
app.use(express.json());

// Weather endpoint implementation
app.get('/weather', async (req, res) => {
  try {
    const { city } = req.query;
    
    if (!city) {
      return res.status(400).json({ 
        error: 'Параметр city обязателен' 
      });
    }

    const API_KEY = process.env.WEATHER_API_KEY;
    const weatherResponse = await axios.get(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}&lang=ru`
    );

    const weatherData = weatherResponse.data;
    
    const formattedWeather = {
      temperature: Math.round(weatherData.main.temp),
      description: weatherData.weather[0].description,
      icon: weatherData.weather[0].icon,
      city: weatherData.name,
      country: weatherData.sys.country,
      feels_like: Math.round(weatherData.main.feels_like),
      humidity: weatherData.main.humidity,
      wind_speed: weatherData.wind.speed
    };

    const temperatureCategory = mockGetTemperatureCategory(formattedWeather.temperature);
    const meme = mockGetRandomMeme(temperatureCategory);

    res.json({
      weather: formattedWeather,
      meme: meme,
      category: temperatureCategory
    });

  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({ 
        error: 'Город не найден. Проверьте правильность написания.' 
      });
    }
    
    res.status(500).json({ 
      error: 'Ошибка при получении данных о погоде' 
    });
  }
});

describe('GET /weather', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return 400 when city parameter is missing', async () => {
    const response = await request(app).get('/weather');
    
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Параметр city обязателен');
  });

  it('should return weather data successfully', async () => {
    const mockWeatherData = {
      main: { temp: 25.7, feels_like: 27.3, humidity: 65 },
      weather: [{ description: 'ясно', icon: '01d' }],
      name: 'Москва',
      sys: { country: 'RU' },
      wind: { speed: 3.5 }
    };

    mockedAxios.get.mockResolvedValue({ data: mockWeatherData });
    mockGetTemperatureCategory.mockReturnValue('warm');
    mockGetRandomMeme.mockReturnValue({ text: 'Test meme', image: 'test.jpg' });

    const response = await request(app).get('/weather?city=Москва');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      weather: {
        temperature: 26,
        description: 'ясно',
        icon: '01d',
        city: 'Москва',
        country: 'RU',
        feels_like: 27,
        humidity: 65,
        wind_speed: 3.5
      },
      meme: { text: 'Test meme', image: 'test.jpg' },
      category: 'warm'
    });
  });

  it('should return 404 when city is not found', async () => {
    mockedAxios.get.mockRejectedValue({
      response: { status: 404, data: { message: 'city not found' } }
    });

    const response = await request(app).get('/weather?city=InvalidCity');

    expect(response.status).toBe(404);
    expect(response.body.error).toBe('Город не найден. Проверьте правильность написания.');
  });

  it('should return 500 for other API errors', async () => {
    mockedAxios.get.mockRejectedValue(new Error('Network error'));

    const response = await request(app).get('/weather?city=TestCity');

    expect(response.status).toBe(500);
    expect(response.body.error).toBe('Ошибка при получении данных о погоде');
  });

  it('should handle special characters in city name', async () => {
    const mockWeatherData = {
      main: { temp: 15, feels_like: 14, humidity: 80 },
      weather: [{ description: 'дождь', icon: '10d' }],
      name: 'Санкт-Петербург',
      sys: { country: 'RU' },
      wind: { speed: 2.1 }
    };

    mockedAxios.get.mockResolvedValue({ data: mockWeatherData });
    mockGetTemperatureCategory.mockReturnValue('cool');
    mockGetRandomMeme.mockReturnValue(null);

    const response = await request(app).get('/weather?city=Санкт-Петербург');

    expect(response.status).toBe(200);
    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.stringContaining(encodeURIComponent('Санкт-Петербург'))
    );
  });
});