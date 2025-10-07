const express = require('express');
const cors = require('cors');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT;

const cache = new Map();
const CACHE_DURATION = 10 * 60 * 1000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

const MEMES_FILE = 'memes.json';

const initializeMemesFile = () => {
  if (!fs.existsSync(MEMES_FILE)) {
    const initialMemes = {
      hot: [
        { 
          "image": "https://i.imgflip.com/30b1gx.jpg", 
          "text": "Когда на улице +30, а тебе надо идти на пары" 
        }
      ],
      warm: [
        { 
          "image": "https://i.imgflip.com/1bij.jpg", 
          "text": "Идеальная погода для кофе и кода" 
        }
      ],
      cool: [
        { 
          "image": "https://i.imgflip.com/23ls.jpg", 
          "text": "Когда прохладно, но еще не холодно" 
        }
      ],
      cold: [
        { 
          "image": "https://i.imgflip.com/1otk96.jpg", 
          "text": "Русская зима: надеваю всё, что есть в шкафу" 
        }
      ],
      freezing: [
        { 
          "image": "https://i.imgflip.com/1g8my4.jpg", 
          "text": "Когда на улице -20, а ты вспомнил, что оставил дома шапку" 
        }
      ]
    };
    fs.writeFileSync(MEMES_FILE, JSON.stringify(initialMemes, null, 2));
  }
};

const loadMemes = () => {
  try {
    const data = fs.readFileSync(MEMES_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error loading memes:', error);
    return {};
  }
};

const saveMemes = (memes) => {
  try {
    fs.writeFileSync(MEMES_FILE, JSON.stringify(memes, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving memes:', error);
    return false;
  }
};

const getTemperatureCategory = (temp) => {
  if (temp >= 30) return 'hot';
  if (temp >= 20) return 'warm';
  if (temp >= 10) return 'cool';
  if (temp >= 0) return 'cold';
  return 'freezing';
};

const getRandomMeme = (category) => {
  const memes = loadMemes();
  const categoryMemes = memes[category] || [];
  
  if (categoryMemes.length === 0) {
    return null;
  }
  
  const randomIndex = Math.floor(Math.random() * categoryMemes.length);
  return categoryMemes[randomIndex];
};

// API Routes

app.get('/weather', async (req, res) => {
  try {
    const { city } = req.query;
    
    if (!city) {
      return res.status(400).json({ 
        error: 'Параметр city обязателен' 
      });
    }

    const cacheKey = city.toLowerCase();
    const cachedData = cache.get(cacheKey);
    
    if (cachedData && Date.now() - cachedData.timestamp < CACHE_DURATION) {
      return res.json(cachedData.data);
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

    const temperatureCategory = getTemperatureCategory(formattedWeather.temperature);
    const meme = getRandomMeme(temperatureCategory);

    const responseData = {
      weather: formattedWeather,
      meme: meme,
      category: temperatureCategory
    };

    cache.set(cacheKey, {
      data: responseData,
      timestamp: Date.now()
    });

    res.json(responseData);

  } catch (error) {
    console.error('Weather API error:', error.response?.data || error.message);
    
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

// POST /memes - добавление новых мемов
app.post('/memes', upload.single('image'), (req, res) => {
  try {
    const { category, text } = req.body;
    
    if (!category || !text) {
      return res.status(400).json({ 
        error: 'Поля category и text обязательны' 
      });
    }

    const validCategories = ['hot', 'warm', 'cool', 'cold', 'freezing'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ 
        error: 'Неверная категория. Допустимые: hot, warm, cool, cold, freezing' 
      });
    }

    const memes = loadMemes();
    
    // Создание нового мема
    const newMeme = {
      text: text,
      image: req.file ? `/uploads/${req.file.filename}` : req.body.imageUrl
    };

    // Добавление мема в категорию
    if (!memes[category]) {
      memes[category] = [];
    }
    
    memes[category].push(newMeme);

    // Сохранение обновленных мемов
    if (saveMemes(memes)) {
      res.status(201).json({
        message: 'Мем успешно добавлен',
        meme: newMeme,
        category: category
      });
    } else {
      res.status(500).json({ 
        error: 'Ошибка при сохранении мема' 
      });
    }

  } catch (error) {
    console.error('Add meme error:', error);
    res.status(500).json({ 
      error: 'Ошибка при добавлении мема' 
    });
  }
});


// Запуск сервера
app.listen(PORT, () => {
  initializeMemesFile();
  console.log(`🚀 Server running on port ${PORT}`);
});