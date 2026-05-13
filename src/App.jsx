import { useState, useEffect } from 'react';
import './App.css';

// Pomocná funkce pro náhodné zamíchání pole (Fisher-Yates algoritmus)
const shuffleArray = (array) => {
  if (!array) return [];
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

function App() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const fetchQuestions = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/ajax0/kvizapi.php?action=listQuestion');
      if (!response.ok) throw new Error('Chyba při načítání otázek ze serveru.');
      const data = await response.json();
      
      // Zpracování dat: Přidáme původní index k odpovědím, abychom ho mohli poslat API
      // a následně pole možností náhodně zamícháme.
      const randomizedQuestions = data.map(q => {
        if (!q.options) return q;
        
        const optionsWithIndex = q.options.map((opt, index) => ({
          originalIndex: index,
          content: opt
        }));
        
        return {
          ...q,
          options: shuffleArray(optionsWithIndex)
        };
      });

      setQuestions(randomizedQuestions);
    } catch (err) {
      setError('Nepodařilo se načíst otázky. Zkontroluj připojení a zkus to znovu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, []);

  // Nyní ukládáme původní index (originalIndex), který očekává API
  const handleSelect = (questionId, originalIndex) => {
    setAnswers({
      ...answers,
      [questionId]: originalIndex
    });
  };

  const handleSubmit = async () => {
    if (isOffline) {
      alert("Jsi offline. Pro vyhodnocení kvízu se musíš připojit k internetu.");
      return;
    }

    const payload = Object.keys(answers).map(key => ({
      id: parseInt(key),
      answer: answers[key]
    }));

    if (payload.length < questions.length) {
      alert("Prosím, odpověz na všechny otázky!");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/ajax0/kvizapi.php?action=validationAnswer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error('Chyba při validaci na serveru.');
      
      const data = await response.json();
      setResults(data);
    } catch (err) {
      setError('Chyba při odesílání odpovědí.');
    } finally {
      setLoading(false);
    }
  };

  const restartQuiz = () => {
    setAnswers({});
    setResults(null);
    fetchQuestions(); // Tím se otázky a odpovědi znovu načtou a zamíchají jinak
  };

  return (
    <div className="app-container">
      <header>
        <h1>Znalostní Kvíz</h1>
        {isOffline && <div className="offline-banner">Jsi offline. Některé funkce mohou být omezené.</div>}
      </header>

      <main>
        {loading && <div className="loader">Načítám...</div>}
        
        {error && (
          <div className="error-message">
            <p>{error}</p>
            <button className="btn" onClick={fetchQuestions}>Zkusit znovu</button>
          </div>
        )}

        {!loading && !error && !results && questions.length > 0 && (
          <div className="quiz-form">
            {questions.map((q, index) => (
              <div key={q.id || index} className="question-card">
                <h3>{index + 1}. {q.question || q.text}</h3>
                <div className="options-grid">
                  {q.options?.map((opt, mapIndex) => {
                    const isSelected = answers[q.id] === opt.originalIndex;
                    const optionText = opt.content.text || opt.content;

                    return (
                      <label 
                        key={mapIndex} 
                        className={`option-label ${isSelected ? 'selected' : ''}`}
                      >
                        <input 
                          type="radio" 
                          name={`question-${q.id}`} 
                          value={opt.originalIndex}
                          checked={isSelected}
                          onChange={() => handleSelect(q.id, opt.originalIndex)}
                        />
                        <span>{optionText}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
            
            <button 
              className="btn btn-primary" 
              onClick={handleSubmit}
              disabled={isOffline || Object.keys(answers).length !== questions.length}
            >
              Vyhodnotit kvíz
            </button>
          </div>
        )}

        {results && (
          <div className="results-card">
            <h2 className="results-title">Výsledky kvízu</h2>
            
            <div className="score-summary">
              Skóre: {results.filter(r => r.correct).length} z {questions.length} správně
              <div className="percentage">
                Úspěšnost: {Math.round((results.filter(r => r.correct).length / questions.length) * 100)} %
              </div>
            </div>

            <div className="results-list">
              {questions.map((q, index) => {
                const resultItem = results.find(r => r.id === q.id);
                const isCorrect = resultItem ? resultItem.correct : false;
                
                // Nalezení správného textu uživatelovy odpovědi pomocí originalIndex
                const selectedOpt = q.options.find(o => o.originalIndex === answers[q.id]);
                const userAnswerText = selectedOpt ? (selectedOpt.content.text || selectedOpt.content) : 'Nevyplněno';

                return (
                  <div key={q.id} className={`result-item ${isCorrect ? 'correct' : 'incorrect'}`}>
                    <h4>{index + 1}. {q.question || q.text}</h4>
                    <p>Tvoje odpověď: <strong>{userAnswerText}</strong></p>
                    <p className="status">{isCorrect ? '✅ Správně' : '❌ Špatně'}</p>
                  </div>
                );
              })}
            </div>

            <button className="btn btn-primary" onClick={restartQuiz}>Spustit nový kvíz</button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;