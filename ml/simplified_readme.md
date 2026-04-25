# Simplified User Role Similarity API

Find users with similar roles using just **username** and **role** - powered by Google Gemini AI.

## 🎯 What it does

**Input:**
- Logged-in user: username + role
- List of users: username + role for each

**Output:**
- Users with similar roles
- Similarity scores (0.0 to 1.0)
- AI explanations of why they're similar

## ⚡ Quick Start

1. **Install & Set API Key**
   ```bash
   pip install fastapi uvicorn google-genai pydantic
   export GEMINI_API_KEY="your_gemini_api_key"
   ```

2. **Run**
   ```bash
   python main.py
   # Server: http://localhost:8007
   # Docs: http://localhost:8007/docs
   ```

## 📖 Simple API Usage

### Main Endpoint: `/api/find-similar-users`

**Request:**
```json
{
  "logged_in_user": {
    "username": "john_doe",
    "role": "Software Engineer"
  },
  "users_list": [
    {"username": "jane_smith", "role": "Frontend Developer"},
    {"username": "mike_chen", "role": "Backend Engineer"},
    {"username": "sarah_wilson", "role": "Marketing Manager"}
  ],
  "similarity_threshold": 0.6
}
```

**Response:**
```json
{
  "similar_users": [
    {
      "username": "jane_smith",
      "role": "Frontend Developer", 
      "similarity_score": 0.85,
      "similarity_reasons": [
        "Both are software development roles",
        "Similar technical responsibilities",
        "Comparable engineering functions"
      ]
    },
    {
      "username": "mike_chen",
      "role": "Backend Engineer",
      "similarity_score": 0.78,
      "similarity_reasons": [
        "Both are engineering positions",
        "Similar technical skill requirements"
      ]
    }
  ]
}
```

## 🚀 Easy Testing

```bash
curl -X POST "http://localhost:8007/api/find-similar-users" \
  -H "Content-Type: application/json" \
  -d '{
    "logged_in_user": {"username": "me", "role": "Data Scientist"},
    "users_list": [
      {"username": "alice", "role": "Machine Learning Engineer"},
      {"username": "bob", "role": "Software Developer"},
      {"username": "carol", "role": "Sales Manager"}
    ]
  }'
```

## 🤖 How AI Works

The AI automatically understands:
- **Job Functions**: Engineering, Management, Sales, Marketing, etc.
- **Seniority Levels**: Junior, Senior, Lead, Manager, Director
- **Technical Domains**: Software, Data, Cloud, Security, etc.
- **Responsibilities**: What each role typically does

**Examples:**
- "Senior Software Engineer" ↔ "Lead Developer" (High similarity)
- "Product Manager" ↔ "Project Manager" (Medium similarity)  
- "Data Scientist" ↔ "Marketing Manager" (Low similarity)

## 📊 Other Endpoints

### Quick Check: `/api/quick-similarity`
```json
{
  "user_role": "Product Manager",
  "users_list": [
    {"username": "alice", "role": "Senior Product Manager"},
    {"username": "bob", "role": "Project Manager"}
  ]
}
```

### Batch Analysis: `/api/simple-batch`
```json
{
  "target_roles": ["Software Engineer", "Data Scientist"],
  "users_list": [
    {"username": "dev1", "role": "Frontend Developer"},
    {"username": "dev2", "role": "ML Engineer"}
  ]
}
```

## 🎯 Perfect For

- **HR Teams**: Find similar employees for teams/projects
- **Managers**: Identify colleagues with related experience
- **Job Seekers**: Find people in similar roles for networking
- **Recruiters**: Match candidates with existing team members

## 🔧 Requirements

- Python 3.8+
- Google Gemini API key (free tier available)
- 2 minutes to set up

That's it! Just usernames and roles - the AI figures out the rest! 🚀