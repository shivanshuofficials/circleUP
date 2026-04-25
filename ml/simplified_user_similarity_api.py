# Simplified User Role Similarity API using Google Gemini
# pip install fastapi uvicorn google-genai pydantic

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any
from datetime import datetime
import os
import json
import re

# Google Gemini
from google import genai
from google.genai import types
from fastapi.middleware.cors import CORSMiddleware

# Initialize FastAPI app
app = FastAPI(
    title="Simplified User Role Similarity API",
    description="Find users with similar roles using only username and role",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Your frontend's URL
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Simplified Pydantic Models
class SimpleUser(BaseModel):
    username: str = Field(..., min_length=1, max_length=100, description="Username or full name")
    role: str = Field(..., min_length=1, max_length=200, description="User's role or job title")

class SimilarityRequest(BaseModel):
    logged_in_user: SimpleUser = Field(..., description="The logged-in user")
    users_list: List[SimpleUser] = Field(..., min_items=1, max_items=100, description="List of users to compare against")
    similarity_threshold: float = Field(0.6, ge=0.0, le=1.0, description="Minimum similarity score (0-1)")
    max_results: int = Field(10, ge=1, le=50, description="Maximum number of similar users to return")

class SimilarUser(BaseModel):
    username: str
    role: str
    similarity_score: float = Field(..., ge=0.0, le=1.0, description="AI-calculated similarity score")
    similarity_reasons: List[str] = Field(..., description="Reasons for similarity")

class SimilarityResponse(BaseModel):
    logged_in_user: SimpleUser
    similar_users: List[SimilarUser]
    total_users_analyzed: int
    similarity_threshold_used: float
    analysis_timestamp: datetime

class QuickRequest(BaseModel):
    user_role: str = Field(..., min_length=1, description="Role to find similar users for")
    users_list: List[SimpleUser] = Field(..., min_items=1, description="List of users with name and role")

# Initialize Gemini Client
def get_gemini_client():
    """Initialize Google Gemini client"""
    api_key = "AIzaSyDcT4F8MDrWgLBpK2JUvpHQDSDzxUAbWao"
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY environment variable not set")
    return genai.Client(api_key=api_key)

def generate_with_gemini(prompt: str) -> str:
    """Generate content using Google Gemini"""
    try:
        client = get_gemini_client()
        model = "gemini-2.5-flash"
        
        contents = [
            types.Content(
                role="user",
                parts=[
                    types.Part.from_text(text=prompt),
                ],
            ),
        ]
        
        generate_content_config = types.GenerateContentConfig(
            response_mime_type="text/plain",
        )
        
        response_chunks = []
        for chunk in client.models.generate_content_stream(
            model=model,
            contents=contents,
            config=generate_content_config,
        ):
            response_chunks.append(chunk.text)
        
        return "".join(response_chunks)
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating content with Gemini: {str(e)}")

def analyze_role_similarity(logged_user: SimpleUser, user_list: List[SimpleUser], threshold: float = 0.6) -> List[SimilarUser]:
    """Analyze role similarity using Google Gemini AI"""
    
    # Prepare user data for AI analysis
    users_data = [{"username": user.username, "role": user.role} for user in user_list]
    
    # Create AI prompt for similarity analysis
    prompt = f"""
Analyze role similarity between a logged-in user and a list of other users.

Logged-in User:
- Username: {logged_user.username}
- Role: {logged_user.role}

Users to Compare:
{json.dumps(users_data, indent=2)}

For each user in the list, calculate a similarity score (0.0 to 1.0) based on:
NOTE : This similarity is for a dating website, so focus on finding users who might be interested in meeting someone with a similar intrests.


Only include users with similarity score >= {threshold}

For each similar user, provide:
1. Username
2. Similarity Score (as decimal between 0.0 and 1.0)
3. Reasons for similarity (2-4 specific reasons explaining why roles are similar)

Format the response as JSON with this structure:
{{
  "similar_users": [
    {{
      "username": "user1",
      "similarity_score": 0.85,
      "reasons": ["Both are software engineering roles", "Similar technical responsibilities", "Comparable seniority level"]
    }},
    {{
      "username": "user2", 
      "similarity_score": 0.72,
      "reasons": ["Related technical functions", "Similar skill requirements"]
    }}
  ]
}}

Only return valid JSON. Do not include any explanatory text outside the JSON.
"""
    
    # Get AI analysis
    ai_response = generate_with_gemini(prompt)
    
    try:
        # Parse AI response
        # Clean the response to extract JSON
        json_match = re.search(r'\{.*\}', ai_response, re.DOTALL)
        if json_match:
            json_str = json_match.group()
            analysis_result = json.loads(json_str)
        else:
            raise ValueError("No valid JSON found in AI response")
        
        # Convert to SimilarUser objects
        similar_users = []
        
        for similar_user_data in analysis_result.get("similar_users", []):
            username = similar_user_data.get("username", "")
            score = float(similar_user_data.get("similarity_score", 0.0))
            reasons = similar_user_data.get("reasons", [])
            
            # Find the original user data
            original_user = None
            for user in user_list:
                if user.username == username:
                    original_user = user
                    break
            
            if original_user and score >= threshold:
                similar_user = SimilarUser(
                    username=original_user.username,
                    role=original_user.role,
                    similarity_score=score,
                    similarity_reasons=reasons
                )
                similar_users.append(similar_user)
        
        # Sort by similarity score (highest first)
        similar_users.sort(key=lambda x: x.similarity_score, reverse=True)
        
        return similar_users
    
    except Exception as e:
        # Fallback: basic keyword matching if AI parsing fails
        print(f"AI parsing failed, using fallback: {e}")
        return fallback_similarity_analysis(logged_user, user_list, threshold)

def fallback_similarity_analysis(logged_user: SimpleUser, user_list: List[SimpleUser], threshold: float) -> List[SimilarUser]:
    """Fallback similarity analysis using basic keyword matching"""
    similar_users = []
    
    logged_role_words = set(logged_user.role.lower().split())
    
    for user in user_list:
        if user.username == logged_user.username:
            continue  # Skip self
        
        score = 0.0
        reasons = []
        
        # Role similarity based on keywords
        user_role_words = set(user.role.lower().split())
        role_overlap = len(logged_role_words.intersection(user_role_words))
        
        if role_overlap > 0:
            role_similarity = role_overlap / max(len(logged_role_words), len(user_role_words))
            score += role_similarity
            reasons.append(f"Similar role keywords: {role_overlap} matches")
        
        # Check for common job function words
        technical_words = {'engineer', 'developer', 'programmer', 'architect', 'analyst', 'scientist'}
        management_words = {'manager', 'director', 'lead', 'supervisor', 'head', 'chief'}
        sales_words = {'sales', 'account', 'business', 'marketing', 'customer'}
        
        logged_categories = set()
        user_categories = set()
        
        for word in logged_role_words:
            if word in technical_words:
                logged_categories.add('technical')
            elif word in management_words:
                logged_categories.add('management')
            elif word in sales_words:
                logged_categories.add('sales')
        
        for word in user_role_words:
            if word in technical_words:
                user_categories.add('technical')
            elif word in management_words:
                user_categories.add('management')
            elif word in sales_words:
                user_categories.add('sales')
        
        category_overlap = len(logged_categories.intersection(user_categories))
        if category_overlap > 0:
            score += 0.3 * category_overlap
            reasons.append(f"Similar job function: {', '.join(logged_categories.intersection(user_categories))}")
        
        # Check for seniority level indicators
        seniority_words = {'junior', 'senior', 'lead', 'principal', 'staff', 'manager', 'director'}
        logged_seniority = logged_role_words.intersection(seniority_words)
        user_seniority = user_role_words.intersection(seniority_words)
        
        if logged_seniority and user_seniority and logged_seniority == user_seniority:
            score += 0.2
            reasons.append(f"Same seniority level: {', '.join(logged_seniority)}")
        
        if score >= threshold:
            similar_user = SimilarUser(
                username=user.username,
                role=user.role,
                similarity_score=round(min(score, 1.0), 3),  # Cap at 1.0
                similarity_reasons=reasons or ["Basic role similarity"]
            )
            similar_users.append(similar_user)
    
    # Sort by similarity score
    similar_users.sort(key=lambda x: x.similarity_score, reverse=True)
    return similar_users

# API Endpoints

@app.post("/api/find-similar-users", response_model=SimilarityResponse)
async def find_similar_users(request: SimilarityRequest):
    """Find users with similar roles to the logged-in user using AI analysis"""
    try:
        # Analyze similarity using AI
        similar_users = analyze_role_similarity(
            logged_user=request.logged_in_user,
            user_list=request.users_list,
            threshold=request.similarity_threshold
        )
        
        # Limit results
        if len(similar_users) > request.max_results:
            similar_users = similar_users[:request.max_results]
        
        return SimilarityResponse(
            logged_in_user=request.logged_in_user,
            similar_users=similar_users,
            total_users_analyzed=len(request.users_list),
            similarity_threshold_used=request.similarity_threshold,
            analysis_timestamp=datetime.now()
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error analyzing user similarity: {str(e)}")

@app.post("/api/quick-similarity")
async def quick_similarity_check(request: QuickRequest):
    """Quick similarity check with minimal input"""
    try:
        # Convert to standard format
        logged_user = SimpleUser(
            username="current_user",
            role=request.user_role
        )
        
        # Analyze similarity
        similar_users = analyze_role_similarity(
            logged_user=logged_user,
            user_list=request.users_list,
            threshold=0.5  # Lower threshold for quick check
        )
        
        # Format simple response
        result = []
        for user in similar_users[:10]:  # Limit to top 10
            result.append({
                "username": user.username,
                "role": user.role,
                "similarity_score": user.similarity_score,
                "reasons": user.similarity_reasons
            })
        
        return {
            "target_role": request.user_role,
            "similar_users": result,
            "total_found": len(result),
            "analysis_timestamp": datetime.now()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error in quick similarity check: {str(e)}")

@app.post("/api/simple-batch")
async def simple_batch_analysis(
    target_roles: List[str],
    users_list: List[SimpleUser],
    similarity_threshold: float = 0.6
):
    """Analyze similarity for multiple target roles at once"""
    try:
        results = {}
        
        for target_role in target_roles:
            # Create temporary logged user for each target role
            temp_user = SimpleUser(
                username="target_user",
                role=target_role
            )
            
            # Find similar users
            similar_users = analyze_role_similarity(
                logged_user=temp_user,
                user_list=users_list,
                threshold=similarity_threshold
            )
            
            # Format results
            results[target_role] = [
                {
                    "username": user.username,
                    "role": user.role,
                    "similarity_score": user.similarity_score,
                    "reasons": user.similarity_reasons
                }
                for user in similar_users[:5]  # Top 5 for each role
            ]
        
        return {
            "batch_analysis": results,
            "target_roles": target_roles,
            "users_analyzed": len(users_list),
            "threshold_used": similarity_threshold,
            "analysis_timestamp": datetime.now()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error in batch analysis: {str(e)}")

# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check with system status"""
    try:
        # Test Gemini connection
        try:
            client = get_gemini_client()
            gemini_status = "available"
        except:
            gemini_status = "unavailable"
        
        return {
            "status": "healthy",
            "service": "Simplified User Role Similarity API",
            "version": "1.0.0",
            "timestamp": datetime.now(),
            "external_services": {
                "google_gemini": gemini_status
            },
            "supported_features": [
                "Simple AI-powered role similarity (username + role only)",
                "Quick similarity checks",
                "Batch similarity analysis",
                "Minimal input requirements"
            ]
        }
        
    except Exception as e:
        return {
            "status": "unhealthy",
            "error": str(e),
            "timestamp": datetime.now()
        }

# Root endpoint
@app.get("/")
async def root():
    return {
        "message": "Simplified User Role Similarity API",
        "version": "1.0.0",
        "description": "Find users with similar roles using only username and role",
        "features": [
            "🤖 AI-powered role similarity analysis using Google Gemini",
            "👥 Simple input: just username and role",
            "📊 Detailed similarity scores and reasoning",
            "⚡ Quick similarity checks",
            "🎯 Batch analysis for multiple roles",
            "🔧 Minimal setup required"
        ],
        "api_endpoints": {
            "find_similar_users": "/api/find-similar-users",
            "quick_similarity": "/api/quick-similarity", 
            "simple_batch": "/api/simple-batch"
        },
        "usage_example": {
            "endpoint": "/api/find-similar-users",
            "method": "POST",
            "input": "logged_in_user: {username, role}, users_list: [{username, role}]",
            "description": "Submit logged-in user and list of users (username + role only)"
        },
        "simplified_features": [
            "Only username and role required",
            "AI infers seniority, skills, and departments from role titles",
            "Smart role function categorization",
            "Automatic keyword and semantic matching"
        ],
        "documentation": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8007)