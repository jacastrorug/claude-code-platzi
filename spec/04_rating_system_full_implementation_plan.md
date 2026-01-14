# PLATZIFLIX RATING SYSTEM - COMPREHENSIVE IMPLEMENTATION PLAN

## EXECUTIVE SUMMARY

This document provides a complete, phased implementation plan for deploying the course rating system (1-5 stars) across all Platziflix platforms. The backend is 95% complete, the frontend is 40% complete, and both mobile platforms require full implementation from scratch.

**Total Estimated Effort:** 48-58 hours
- Backend completion: 1-2 hours
- Frontend completion: 10-12 hours
- Android implementation: 18-22 hours
- iOS implementation: 18-22 hours

---

## 1. ARCHITECTURE OVERVIEW

### 1.1 High-Level Design

```
┌─────────────────────────────────────────────────────────────────┐
│                        RATING SYSTEM                             │
└─────────────────────────────────────────────────────────────────┘

Backend (PostgreSQL + FastAPI)
    │
    ├── CourseRating Model (id, course_id, user_id, rating, timestamps)
    ├── Service Layer (6 methods: CRUD + stats)
    ├── REST API (6 endpoints)
    └── Business Rules:
        • Rating: 1-5 stars (integer)
        • UNIQUE constraint per user/course
        • Soft deletes (deleted_at)
        • Automatic UPDATE on re-rate
        • Aggregated stats calculation

Frontend (Next.js 15 + React 19)
    │
    ├── StarRating Component (read-only display) ✅
    ├── RatingInput Component (interactive) ❌
    ├── API Service Layer ✅
    ├── Rating Modal/Form ❌
    └── State Management:
        • User authentication context
        • Optimistic updates
        • Error boundaries

Android (Kotlin + Jetpack Compose)
    │
    ├── DTOs (RatingDTO, RatingStatsDTO)
    ├── Domain Models (Rating, RatingStats)
    ├── Mappers (DTO ↔ Domain)
    ├── Repository Pattern
    ├── ViewModel (state management)
    └── UI (Composables)

iOS (Swift + SwiftUI)
    │
    ├── DTOs (RatingDTO, RatingStatsDTO)
    ├── Domain Models (Rating, RatingStats)
    ├── Mappers (DTO → Domain)
    ├── Repository Protocol
    ├── ViewModel (@Published state)
    └── Views (SwiftUI)
```

### 1.2 Data Flow

```
User Action → UI Component → ViewModel/State
                                    ↓
                            API Service Call
                                    ↓
                            Backend Endpoint
                                    ↓
                            Service Layer
                                    ↓
                        Database (PostgreSQL)
                                    ↓
                            Response DTO
                                    ↓
                            Mapper (DTO → Domain)
                                    ↓
                        UI Update (Optimistic)
```

### 1.3 API Contract

**Base URL:** `http://localhost:8000`

| Method | Endpoint | Request Body | Response | Description |
|--------|----------|--------------|----------|-------------|
| POST | `/courses/{course_id}/ratings` | `{user_id: int, rating: int}` | `RatingResponse` | Create/Update rating |
| GET | `/courses/{course_id}/ratings` | - | `RatingResponse[]` | List all ratings |
| GET | `/courses/{course_id}/ratings/stats` | - | `RatingStatsResponse` | Aggregated stats |
| GET | `/courses/{course_id}/ratings/{user_id}` | - | `RatingResponse` | User's rating |
| PUT | `/courses/{course_id}/ratings/{user_id}` | `{user_id: int, rating: int}` | `RatingResponse` | Update rating |
| DELETE | `/courses/{course_id}/ratings/{user_id}` | - | `204 No Content` | Soft delete |

**DTOs:**

```typescript
// RatingResponse
{
  id: number
  course_id: number
  user_id: number
  rating: number  // 1-5
  created_at: string  // ISO 8601
  updated_at: string  // ISO 8601
}

// RatingStatsResponse
{
  average_rating: number  // 0.0-5.0, rounded to 2 decimals
  total_ratings: number
  rating_distribution: {
    "1": number,
    "2": number,
    "3": number,
    "4": number,
    "5": number
  }
}

// RatingRequest
{
  user_id: number  // > 0
  rating: number   // 1-5
}
```

### 1.4 Cross-Platform Consistency Strategy

**Design System:**
- Star icon: 24x24px SVG (consistent across platforms)
- Colors: Gold (#FFD700) for filled, Gray (#E0E0E0) for empty
- Sizes: small (16px), medium (20px), large (24px)
- Spacing: 4px between stars

**UX Patterns:**
1. **Display Mode:** Show average rating + total count
2. **Input Mode:** Clickable stars with hover preview
3. **Feedback:** Immediate visual feedback + success toast
4. **Error Handling:** Inline validation + error toasts
5. **Loading States:** Skeleton loaders during fetch

**Business Logic Consistency:**
- User can rate once per course
- Rating can be updated anytime
- Deletion requires confirmation
- Anonymous users see ratings but cannot rate

---

## 2. IMPLEMENTATION PHASES

### PHASE 0: Backend Finalization (1-2 hours)
**Dependencies:** None
**Deliverables:** Production-ready backend

### PHASE 1: Frontend Core (10-12 hours)
**Dependencies:** Phase 0
**Deliverables:** Interactive rating system in web app

### PHASE 2: Android Data Layer (6-8 hours)
**Dependencies:** Phase 0
**Deliverables:** Data fetching and mapping ready

### PHASE 3: Android UI Layer (12-14 hours)
**Dependencies:** Phase 2
**Deliverables:** Complete Android rating UI

### PHASE 4: iOS Data Layer (6-8 hours)
**Dependencies:** Phase 0
**Deliverables:** Data fetching and mapping ready

### PHASE 5: iOS UI Layer (12-14 hours)
**Dependencies:** Phase 4
**Deliverables:** Complete iOS rating UI

### PHASE 6: Testing & QA (10 hours)
**Dependencies:** All previous phases
**Deliverables:** Tested, production-ready system

---

## 3. DETAILED IMPLEMENTATION STEPS

### PHASE 0: BACKEND FINALIZATION

**Effort:** 1-2 hours
**Priority:** CRITICAL

#### 3.0.1 Fix Seed Data Script

**File:** `/Backend/app/db/seed.py`

**Changes Required:**

1. **Import CourseRating model**
   ```python
   # Line 9 - Add import
   from app.models import Teacher, Course, Lesson, course_teachers, CourseRating
   ```

2. **Add sample ratings in `create_sample_data()`**
   ```python
   # After line 145 (after lessons are created)

   # Create sample ratings
   ratings_data = [
       # Course 1 ratings (React)
       {"course_id": course1.id, "user_id": 1, "rating": 5},
       {"course_id": course1.id, "user_id": 2, "rating": 4},
       {"course_id": course1.id, "user_id": 3, "rating": 5},
       {"course_id": course1.id, "user_id": 4, "rating": 3},
       {"course_id": course1.id, "user_id": 5, "rating": 5},

       # Course 2 ratings (Python)
       {"course_id": course2.id, "user_id": 1, "rating": 5},
       {"course_id": course2.id, "user_id": 3, "rating": 4},
       {"course_id": course2.id, "user_id": 6, "rating": 5},

       # Course 3 ratings (JavaScript)
       {"course_id": course3.id, "user_id": 2, "rating": 4},
       {"course_id": course3.id, "user_id": 4, "rating": 5},
   ]

   for rating_data in ratings_data:
       rating = CourseRating(
           course_id=rating_data["course_id"],
           user_id=rating_data["user_id"],
           rating=rating_data["rating"],
           created_at=datetime.utcnow(),
           updated_at=datetime.utcnow()
       )
       db.add(rating)

   db.commit()

   # Update success message
   print(f"   - Created {len(ratings_data)} ratings")
   ```

3. **Fix `clear_all_data()` FK constraint**
   ```python
   # Line 165 - Add CourseRating deletion BEFORE Course deletion
   def clear_all_data():
       db: Session = SessionLocal()
       try:
           # Delete in reverse order to avoid foreign key constraints
           db.query(Lesson).delete()
           db.query(CourseRating).delete()  # ADD THIS LINE
           db.execute(course_teachers.delete())
           db.query(Course).delete()
           db.query(Teacher).delete()
           db.commit()
   ```

**Testing:**
```bash
cd Backend
make seed-fresh  # Should complete without errors
```

#### 3.0.2 Add API Documentation

**File:** `/Backend/specs/rating_endpoints.md` (create new)

**Content:**
```markdown
# Rating Endpoints

## POST /courses/{course_id}/ratings
Create or update a rating for a course.

**Request:**
- course_id (path): Course ID
- Body: { user_id: number, rating: number (1-5) }

**Response:** 201 Created
```json
{
  "id": 1,
  "course_id": 1,
  "user_id": 42,
  "rating": 5,
  "created_at": "2025-01-05T10:30:00",
  "updated_at": "2025-01-05T10:30:00"
}
```

## GET /courses/{course_id}/ratings
List all ratings for a course.

**Response:** 200 OK
```json
[
  {
    "id": 1,
    "course_id": 1,
    "user_id": 42,
    "rating": 5,
    "created_at": "2025-01-05T10:30:00",
    "updated_at": "2025-01-05T10:30:00"
  }
]
```

## GET /courses/{course_id}/ratings/stats
Get aggregated rating statistics.

**Response:** 200 OK
```json
{
  "average_rating": 4.5,
  "total_ratings": 10,
  "rating_distribution": {
    "1": 0,
    "2": 1,
    "3": 2,
    "4": 3,
    "5": 4
  }
}
```

## GET /courses/{course_id}/ratings/{user_id}
Get a specific user's rating.

**Response:** 200 OK | 404 Not Found

## PUT /courses/{course_id}/ratings/{user_id}
Update an existing rating.

**Request:**
- Body: { user_id: number, rating: number (1-5) }

**Response:** 200 OK

## DELETE /courses/{course_id}/ratings/{user_id}
Soft delete a rating.

**Response:** 204 No Content
```

---

## 4. TECHNICAL SPECIFICATIONS

### 4.1 Rating Input UX Specifications

**Desktop/Web:**
- Hover: Preview rating with lighter color
- Click: Set rating permanently
- Keyboard: Arrow keys to navigate, Enter to select
- Touch: Tap to rate (no hover)

**Mobile:**
- Tap: Immediate selection
- Visual feedback: Scale animation (1.0 → 1.1)
- Haptic feedback: Light impact on tap

### 4.2 State Management Approach

**Frontend (React):**
```typescript
// Optimistic update pattern
const handleRatingSubmit = async (rating: number) => {
  // 1. Update UI immediately
  setLocalRating(rating);

  // 2. Call API
  try {
    const result = await ratingsApi.createRating(courseId, { userId, rating });
    // 3. Confirm with server response
    setLocalRating(result.rating);
  } catch (error) {
    // 4. Rollback on error
    setLocalRating(previousRating);
    showErrorToast(error.message);
  }
};
```

**Android (Kotlin):**
```kotlin
// ViewModel pattern with sealed state
sealed class RatingUiState {
    object Idle : RatingUiState()
    object Loading : RatingUiState()
    data class Success(val rating: Rating) : RatingUiState()
    data class Error(val message: String) : RatingUiState()
}
```

**iOS (Swift):**
```swift
// Published properties with Combine
class RatingViewModel: ObservableObject {
    @Published var ratingState: RatingState = .idle
    @Published var userRating: Rating? = nil
}
```

### 4.3 Error Handling Strategy

**Backend Errors:**
- 400: Validation error → Show inline error in form
- 404: Resource not found → Redirect or show "Course not found"
- 409: Conflict → Refresh and retry
- 500: Server error → Show generic error toast

**Network Errors:**
- Timeout → Show retry button
- Offline → Show "You're offline" message
- Connection refused → Check backend health

**Client-side Validation:**
- Rating must be 1-5 (enforce in UI)
- User must be authenticated
- Course must exist

### 4.4 Loading States

**Skeleton Loaders:**
```
┌─────────────────────────────┐
│ ████ ████ ████ ████ ████    │  ← Star placeholders
│ ████████                     │  ← "Loading..." text
└─────────────────────────────┘
```

**Progressive Enhancement:**
1. Show cached data immediately
2. Fetch fresh data in background
3. Update UI when fresh data arrives

### 4.5 API Integration Patterns

**Retry Logic:**
```typescript
const fetchWithRetry = async (fn, retries = 3) => {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === retries - 1) throw error;
      await delay(1000 * Math.pow(2, i)); // Exponential backoff
    }
  }
};
```

**Caching Strategy:**
- Stats: Cache for 5 minutes
- User rating: Cache until mutation
- Course list: Cache for 1 minute

---

## 5. QUALITY ASSURANCE

### 5.1 Testing Strategy Per Platform

**Backend (Python/Pytest):**
- Unit tests: Service methods (already exist)
- Integration tests: API endpoints (already exist)
- Additional: Seed data verification test

**Frontend (Vitest + React Testing Library):**
```typescript
// RatingInput.test.tsx
describe('RatingInput', () => {
  it('calls onChange when star is clicked', () => {
    const onChange = vi.fn();
    render(<RatingInput value={0} onChange={onChange} />);

    const thirdStar = screen.getAllByRole('radio')[2];
    fireEvent.click(thirdStar);

    expect(onChange).toHaveBeenCalledWith(3);
  });
});
```

**Android (JUnit + Mockk):**
```kotlin
@Test
fun `submitRating updates state to Success`() = runTest {
    val mockRepo = mockk<RatingRepository>()
    coEvery { mockRepo.createRating(any(), any(), any()) } returns
        Result.success(mockRating)
    val viewModel = RatingViewModel(mockRepo)

    viewModel.submitRating(1, 1, 5)

    advanceUntilIdle()
    assert(viewModel.ratingState.value is RatingUiState.Success)
}
```

**iOS (XCTest):**
```swift
func testRatingSubmission() async throws {
    let mockRepo = MockRatingRepository()
    let viewModel = RatingViewModel(repository: mockRepo)

    await viewModel.submitRating(courseId: 1, userId: 1, rating: 5)

    XCTAssertEqual(viewModel.ratingState, .success)
}
```

### 5.2 Integration Testing

**E2E Test Scenario:**
```gherkin
Scenario: User rates a course
  Given I am logged in as user #1
  And I am on the course detail page for "React Course"
  When I click "Rate This Course"
  And I select 5 stars
  And I click "Submit"
  Then I see "Rating submitted successfully"
  And the course shows 5 stars as my rating
  And the average rating updates
```

### 5.3 User Acceptance Criteria

- [ ] User can view average rating on course cards
- [ ] User can view detailed stats on course detail page
- [ ] Authenticated user can submit a rating (1-5 stars)
- [ ] User can update their existing rating
- [ ] User can delete their rating
- [ ] Rating submission shows immediate feedback
- [ ] Error messages are clear and actionable
- [ ] Star icons are accessible (screen readers)
- [ ] Mobile touch targets are at least 44x44px
- [ ] Loading states prevent duplicate submissions

---

## 6. RISK ANALYSIS

### 6.1 Technical Risks

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Backend FK constraint errors | HIGH | MEDIUM | Fix seed.py first (Phase 0) |
| Mobile API 404 errors | MEDIUM | LOW | Graceful null handling in mappers |
| Race conditions in optimistic updates | MEDIUM | MEDIUM | Debounce + request cancellation |
| Inconsistent star rendering across platforms | LOW | MEDIUM | Design system tokens |
| Performance with 1000+ ratings | MEDIUM | LOW | Paginate rating list endpoint |

### 6.2 Cross-Platform Inconsistencies to Avoid

**Design:**
- Star color must be exactly `#FFD700` everywhere
- Spacing between stars: 4px
- Size variants match: 16px/20px/24px

**Business Logic:**
- All platforms validate rating 1-5
- All handle 404 as "no rating" not error
- Deletion requires confirmation dialog

**Error Messages:**
- Use same error message text across platforms
- Example: "Rating must be between 1 and 5 stars"

### 6.3 Performance Considerations

**Backend:**
- Add index on `course_ratings.course_id` (already exists)
- Consider materialized view for stats if > 10k ratings/course
- Use `EXPLAIN ANALYZE` to verify query performance

**Frontend:**
- Debounce hover events (300ms)
- Lazy load rating distribution chart
- Use React.memo for StarRating component

**Mobile:**
- Cache rating stats in ViewModel
- Don't refetch on every screen focus
- Use LazyColumn/LazyVGrid for rating lists

---

## 7. TIMELINE & EFFORT ESTIMATES

### 7.1 Detailed Breakdown

| Phase | Component | Hours | Parallelizable? |
|-------|-----------|-------|-----------------|
| **Phase 0: Backend** |
| | Fix seed.py | 0.5 | No |
| | Add documentation | 0.5 | Yes (with above) |
| | Testing & validation | 0.5 | No |
| **Subtotal** | | **1-2h** | |
| **Phase 1: Frontend** |
| | RatingInput component | 2 | No |
| | RatingModal component | 3 | No |
| | UserContext | 1 | Yes (with modal) |
| | Update CourseDetail | 2 | No |
| | RatingDistribution (optional) | 2 | Yes |
| | Testing | 2 | No |
| **Subtotal** | | **10-12h** | |
| **Phase 2: Android Data** |
| | DTOs & Models | 1 | No |
| | Mappers | 1 | Yes (with DTOs) |
| | API Service | 1 | No |
| | Repository | 2 | No |
| | DI setup | 0.5 | Yes |
| | Testing | 1 | No |
| **Subtotal** | | **6-8h** | |
| **Phase 3: Android UI** |
| | StarRatingDisplay | 1 | No |
| | RatingInput | 2 | Yes |
| | RatingBottomSheet | 3 | No |
| | Update CourseCard | 1 | Yes |
| | CourseDetailScreen | 3 | No |
| | RatingViewModel | 2 | Yes (with screen) |
| | Testing | 2 | No |
| **Subtotal** | | **12-14h** | |
| **Phase 4: iOS Data** |
| | DTOs & Models | 1 | No |
| | Mappers | 1 | Yes |
| | API Endpoints | 1 | No |
| | Repository | 2 | No |
| | Testing | 1 | No |
| **Subtotal** | | **6-8h** | |
| **Phase 5: iOS UI** |
| | StarRatingView | 1 | No |
| | RatingInputView | 2 | Yes |
| | RatingSheet | 3 | No |
| | Update CourseCardView | 1 | Yes |
| | CourseDetailView | 3 | No |
| | RatingViewModel | 2 | Yes |
| | Testing | 2 | No |
| **Subtotal** | | **12-14h** | |
| **Phase 6: Integration Testing** |
| | E2E tests | 3 | No |
| | Cross-platform QA | 3 | No |
| | Bug fixes buffer | 4 | No |
| **Subtotal** | | **10h** | |
| **TOTAL** | | **48-58h** | |

### 7.2 Resource Allocation

**Single developer (sequential):**
- Backend: Day 1 morning
- Frontend: Days 1-2
- Android: Days 3-4
- iOS: Days 5-6
- Testing: Day 7
- **Total: 7-8 working days**

**Team of 3 (parallel):**
- Developer 1: Backend + Frontend (3 days)
- Developer 2: Android (3 days)
- Developer 3: iOS (3 days)
- All: Integration testing (1 day)
- **Total: 4 working days**

### 7.3 Critical Path

```
Phase 0 (Backend) → BLOCKS ALL OTHER PHASES
    ↓
Phase 1 (Frontend) ← Can run in parallel with ↓
Phase 2+3 (Android) ← Can run in parallel with ↓
Phase 4+5 (iOS)
    ↓
Phase 6 (Testing) ← MUST wait for all UI phases
```

**Critical path:** Backend → Any UI platform → Testing
**Shortest timeline:** 4 days with 3 developers

---

## 8. IMPLEMENTATION CHECKLIST

### Phase 0: Backend ✓

- [ ] Update `/Backend/app/db/seed.py` with CourseRating import
- [ ] Add 10 sample ratings in `create_sample_data()`
- [ ] Fix `clear_all_data()` FK constraint
- [ ] Run `make seed-fresh` successfully
- [ ] Create `/Backend/specs/rating_endpoints.md`
- [ ] Verify all 6 endpoints in Swagger UI

### Phase 1: Frontend ✓

- [ ] Create `/Frontend/src/components/RatingInput/`
- [ ] Create `/Frontend/src/components/RatingModal/`
- [ ] Create `/Frontend/src/contexts/UserContext.tsx`
- [ ] Update `/Frontend/src/app/course/[slug]/page.tsx`
- [ ] Update `/Frontend/src/components/CourseDetail/CourseDetail.tsx`
- [ ] Add UserProvider to `/Frontend/src/app/layout.tsx`
- [ ] (Optional) Create `/Frontend/src/components/RatingDistribution/`
- [ ] Write tests for RatingInput and RatingModal
- [ ] Manual testing: Rate, update, delete flows

### Phase 2: Android Data ✓

- [ ] Create `/data/entities/RatingDTO.kt`
- [ ] Update `/data/entities/CourseDTO.kt`
- [ ] Create `/domain/models/Rating.kt`
- [ ] Update `/domain/models/Course.kt`
- [ ] Create `/data/mappers/RatingMapper.kt`
- [ ] Update `/data/mappers/CourseMapper.kt`
- [ ] Update `/data/network/ApiService.kt`
- [ ] Create `/domain/repositories/RatingRepository.kt`
- [ ] Create `/data/repositories/RemoteRatingRepository.kt`
- [ ] Update `/di/AppModule.kt`
- [ ] Write repository tests

### Phase 3: Android UI ✓

- [ ] Create `/presentation/components/StarRatingDisplay.kt`
- [ ] Create `/presentation/components/RatingInput.kt`
- [ ] Update `/presentation/courses/components/CourseCard.kt`
- [ ] Create `/presentation/rating/viewmodel/RatingViewModel.kt`
- [ ] Create `/presentation/rating/components/RatingBottomSheet.kt`
- [ ] Create `/presentation/coursedetail/screen/CourseDetailScreen.kt`
- [ ] Wire up navigation to CourseDetailScreen
- [ ] Write UI tests
- [ ] Manual testing on emulator

### Phase 4: iOS Data ✓

- [ ] Create `/Data/Entities/RatingDTO.swift`
- [ ] Update `/Data/Entities/CourseDTO.swift`
- [ ] Create `/Domain/Models/Rating.swift`
- [ ] Update `/Domain/Models/Course.swift`
- [ ] Create `/Data/Mapper/RatingMapper.swift`
- [ ] Update `/Data/Mapper/CourseMapper.swift`
- [ ] Update `/Data/Repositories/CourseAPIEndpoints.swift`
- [ ] Create `/Domain/Repositories/RatingRepositoryProtocol.swift`
- [ ] Create `/Data/Repositories/RemoteRatingRepository.swift`
- [ ] Write repository tests

### Phase 5: iOS UI ✓

- [ ] Create `/Presentation/Views/StarRatingView.swift`
- [ ] Create `/Presentation/Views/RatingInputView.swift`
- [ ] Update `/Presentation/Views/CourseCardView.swift`
- [ ] Create `/Presentation/ViewModels/RatingViewModel.swift`
- [ ] Create `/Presentation/Views/RatingSheet.swift`
- [ ] Create `/Presentation/Views/CourseDetailView.swift`
- [ ] Wire up navigation to CourseDetailView
- [ ] Write UI tests
- [ ] Manual testing on simulator

### Phase 6: Testing & QA ✓

- [ ] E2E test: Rate course flow (all platforms)
- [ ] E2E test: Update rating flow
- [ ] E2E test: Delete rating flow
- [ ] Cross-platform: Verify consistent star rendering
- [ ] Cross-platform: Verify consistent error messages
- [ ] Accessibility: Screen reader testing
- [ ] Performance: Test with 100+ ratings
- [ ] Security: Verify user can only edit own ratings
- [ ] Bug fixes based on findings
- [ ] Final deployment checklist

---

## 9. APPENDIX: FILE REFERENCE

### Backend Files
```
/Backend/app/
  ├── models/course_rating.py          [EXISTS - 95% complete]
  ├── services/course_service.py       [EXISTS - Complete]
  ├── main.py                          [EXISTS - Rating endpoints 144-434]
  ├── db/seed.py                       [NEEDS UPDATE]
  └── specs/rating_endpoints.md        [NEEDS CREATION]
```

### Frontend Files
```
/Frontend/src/
  ├── components/
  │   ├── StarRating/                  [EXISTS - Read-only]
  │   ├── RatingInput/                 [NEEDS CREATION]
  │   ├── RatingModal/                 [NEEDS CREATION]
  │   ├── RatingDistribution/          [OPTIONAL]
  │   └── CourseDetail/                [NEEDS UPDATE]
  ├── services/ratingsApi.ts           [EXISTS - Complete]
  ├── types/rating.ts                  [EXISTS - Complete]
  ├── contexts/UserContext.tsx         [NEEDS CREATION]
  └── app/
      ├── layout.tsx                   [NEEDS UPDATE]
      └── course/[slug]/page.tsx       [NEEDS UPDATE]
```

### Android Files
```
/Mobile/PlatziFlixAndroid/app/src/main/java/com/espaciotiago/platziflixandroid/
  ├── data/
  │   ├── entities/
  │   │   ├── RatingDTO.kt             [NEEDS CREATION]
  │   │   └── CourseDTO.kt             [NEEDS UPDATE]
  │   ├── mappers/
  │   │   ├── RatingMapper.kt          [NEEDS CREATION]
  │   │   └── CourseMapper.kt          [NEEDS UPDATE]
  │   ├── network/ApiService.kt        [NEEDS UPDATE]
  │   └── repositories/
  │       └── RemoteRatingRepository.kt [NEEDS CREATION]
  ├── domain/
  │   ├── models/
  │   │   ├── Rating.kt                [NEEDS CREATION]
  │   │   └── Course.kt                [NEEDS UPDATE]
  │   └── repositories/
  │       └── RatingRepository.kt      [NEEDS CREATION]
  ├── presentation/
  │   ├── components/
  │   │   ├── StarRatingDisplay.kt     [NEEDS CREATION]
  │   │   └── RatingInput.kt           [NEEDS CREATION]
  │   ├── courses/
  │   │   └── components/CourseCard.kt [NEEDS UPDATE]
  │   ├── rating/
  │   │   ├── viewmodel/RatingViewModel.kt [NEEDS CREATION]
  │   │   └── components/RatingBottomSheet.kt [NEEDS CREATION]
  │   └── coursedetail/
  │       └── screen/CourseDetailScreen.kt [NEEDS CREATION]
  └── di/AppModule.kt                  [NEEDS UPDATE]
```

### iOS Files
```
/Mobile/PlatziFlixiOS/PlatziFlixiOS/
  ├── Data/
  │   ├── Entities/
  │   │   ├── RatingDTO.swift          [NEEDS CREATION]
  │   │   └── CourseDTO.swift          [NEEDS UPDATE]
  │   ├── Mapper/
  │   │   ├── RatingMapper.swift       [NEEDS CREATION]
  │   │   └── CourseMapper.swift       [NEEDS UPDATE]
  │   └── Repositories/
  │       ├── CourseAPIEndpoints.swift [NEEDS UPDATE]
  │       └── RemoteRatingRepository.swift [NEEDS CREATION]
  ├── Domain/
  │   ├── Models/
  │   │   ├── Rating.swift             [NEEDS CREATION]
  │   │   └── Course.swift             [NEEDS UPDATE]
  │   └── Repositories/
  │       └── RatingRepositoryProtocol.swift [NEEDS CREATION]
  └── Presentation/
      ├── Views/
      │   ├── StarRatingView.swift     [NEEDS CREATION]
      │   ├── RatingInputView.swift    [NEEDS CREATION]
      │   ├── RatingSheet.swift        [NEEDS CREATION]
      │   ├── CourseCardView.swift     [NEEDS UPDATE]
      │   └── CourseDetailView.swift   [NEEDS CREATION]
      └── ViewModels/
          └── RatingViewModel.swift    [NEEDS CREATION]
```

---

## SUMMARY

This implementation plan provides a complete, phased approach to deploying the rating system across all Platziflix platforms. The plan prioritizes:

1. **Backend stability first** - Fix critical bugs before building on top
2. **Layered architecture** - Data layer before UI layer for mobile
3. **Cross-platform consistency** - Shared design tokens and business logic
4. **Quality assurance** - Testing at every phase
5. **Risk mitigation** - Early identification of technical challenges

**Next Steps:**
1. Review this plan with the team
2. Assign resources per phase
3. Begin Phase 0 (Backend finalization)
4. Track progress using the implementation checklist
5. Conduct phase reviews before moving to next phase

**Expected Outcome:**
A production-ready, cross-platform rating system that provides users with the ability to rate courses, view aggregated statistics, and maintain their ratings across all platforms with a consistent, high-quality experience.
