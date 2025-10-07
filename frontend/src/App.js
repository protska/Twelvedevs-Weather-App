import { motion } from 'framer-motion';
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const WeatherApp = () => {
  const [city, setCity] = useState('');
  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [meme, setMeme] = useState(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [newMeme, setNewMeme] = useState({ category: 'hot', text: '', imageUrl: '' });

  // Функция для получения погоды
  const fetchWeather = async (cityName = city) => {
    if (!cityName.trim()) {
      setError('Введите название города');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await axios.get(`${API_BASE_URL}/weather?city=${encodeURIComponent(cityName)}`);
      const data = response.data;

      setWeatherData(data.weather);
      setMeme(data.meme);

      // Обновление URL для кнопки "Поделиться"
      window.history.replaceState(null, '', `?city=${encodeURIComponent(cityName)}`);

    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Город не найден. Проверьте правильность написания.';
      setError(errorMessage);
      setWeatherData(null);
      setMeme(null);
    } finally {
      setLoading(false);
    }
  };

  // Функция для добавления мема
  const addMeme = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE_URL}/memes`, newMeme);
      alert('Мем успешно добавлен!');
      setNewMeme({ category: 'hot', text: '', imageUrl: '' });
    } catch (err) {
      alert('Ошибка при добавлении мема: ' + (err.response?.data?.error || err.message));
    }
  };

  // Функция для копирования ссылки
  const shareWeather = async () => {
    const currentUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(currentUrl);
      alert('Ссылка скопирована в буфер обмена!');
    } catch (err) {
      // Fallback для старых браузеров
      const textArea = document.createElement('textarea');
      textArea.value = currentUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      alert('Ссылка скопирована в буфер обмена!');
    }
  };

  // Обработчик отправки формы
  const handleSubmit = (e) => {
    e.preventDefault();
    fetchWeather();
  };

  // Загрузка погоды для города из URL при монтировании
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const cityFromUrl = urlParams.get('city');
    if (cityFromUrl) {
      setCity(cityFromUrl);
      fetchWeather(cityFromUrl);
    }
  }, []);

  const temperatureAnimation = useMemo(() => {
    if (!weatherData) return {};
    const isExtreme = weatherData.temperature < -10 || weatherData.temperature > 30;
    return isExtreme ? {
      animate: { rotate: [0, -5, 5, -5, 5, 0] },
      transition: { duration: 0.85, repeat: Infinity, repeatType: 'reverse' }
    } : {};
  }, [weatherData?.temperature]);

  return (
    <div className="weather-app">
      <header className="app-header">
        <h1>🌤️ Weather Memes</h1>
        <p>Узнай погоду и получи порцию юмора!</p>
        <button 
          className="admin-toggle"
          onClick={() => setShowAdmin(!showAdmin)}
        >
          {showAdmin ? '← Назад к погоде' : 'Добавление мемов'}
        </button>
      </header>

      <main className="app-main">
        {!showAdmin ? (
          <>
            {/* Форма ввода */}
            <form onSubmit={handleSubmit} className="weather-form">
              <div className="input-group">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Введите город..."
                  className="city-input"
                />
                <button 
                  type="submit" 
                  className="weather-button"
                  disabled={loading}
                >
                  {loading ? 'Загрузка...' : 'Узнать погоду'}
                </button>
              </div>
            </form>

            {error && <div className="error-message">{error}</div>}

            {/* Блок с погодой */}
            {weatherData && (
              <div className="weather-container">
                <motion.div className="weather-card"
                  initial={{ opacity: 0, y: 20 }} // Начальное: прозрачный и сдвинут вниз
                  animate={{ opacity: 1, y: 0 }} // Целевое: видимый и на месте
                  transition={{ duration: 0.5, ease: 'easeInOut' }} // 0.5 секунды, плавно
                >
                  <div className="weather-header">
                    <h2>{weatherData.city}, {weatherData.country}</h2>
                  </div>
                  <div className="weather-info">
                    <div className="temperature-section">
                      <img 
                        src={`https://openweathermap.org/img/wn/${weatherData.icon}@2x.png`}
                        alt={weatherData.description}
                        className="weather-icon"
                      />
                      <motion.div className="temperature" {...temperatureAnimation}>
                        {weatherData.temperature}°C
                      </motion.div>
                    </div>
                    <div className="weather-description">
                      {weatherData.description}
                    </div>
                    <div className="weather-details">
                      <div>Ощущается как: {weatherData.feels_like}°C</div>
                      <div>Влажность: {weatherData.humidity}%</div>
                      <div>Ветер: {weatherData.wind_speed} м/с</div>
                    </div>
                  </div>
                </motion.div>

                {/* Блок с мемом/шуткой */}
                {meme && (
                  <div className="meme-card">
                    <h3>По случаю погоды:</h3>
                    {meme.image ? (
                      <div className="meme-content">
                        <img 
                          src={meme.image.startsWith('http') ? meme.image : `${API_BASE_URL}${meme.image}`} 
                          alt="Погодный мем" 
                          className="meme-image" 
                        />
                        <p className="meme-text">{meme.text}</p>
                      </div>
                    ) : (
                      <div className="joke-content">
                        <p className="joke-text">"{meme.text}"</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Кнопка поделиться */}
                <button onClick={shareWeather} className="share-button">
                  📤 Поделиться погодой
                </button>
              </div>
            )}
          </>
        ) : (
          /* Добавление мемов */
          <div className="admin-panel">
            <h2>Добавление новых мемов</h2>
            <form onSubmit={addMeme} className="meme-form">
              <div className="form-group">
                <label>Категория:</label>
                <select 
                  value={newMeme.category} 
                  onChange={(e) => setNewMeme({...newMeme, category: e.target.value})}
                >
                  <option value="hot">Жарко (≥30°C)</option>
                  <option value="warm">Тепло (20-29°C)</option>
                  <option value="cool">Прохладно (10-19°C)</option>
                  <option value="cold">Холодно (0-9°C)</option>
                  <option value="freezing">Мороз ({'<'}0°C)</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Текст мема:</label>
                <textarea 
                  value={newMeme.text}
                  onChange={(e) => setNewMeme({...newMeme, text: e.target.value})}
                  placeholder="Введите текст мема или шутку..."
                  rows="3"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>URL изображения (опционально):</label>
                <input
                  type="url"
                  value={newMeme.imageUrl}
                  onChange={(e) => setNewMeme({...newMeme, imageUrl: e.target.value})}
                  placeholder="https://example.com/meme.jpg"
                />
              </div>
              
              <button type="submit" className="add-meme-button">
                Добавить мем
              </button>
            </form>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Сделано с ❤️</p>
      </footer>
    </div>
  );
};

export default WeatherApp;