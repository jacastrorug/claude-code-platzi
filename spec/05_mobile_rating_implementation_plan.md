# PLATZIFLIX MOBILE - RATING SYSTEM IMPLEMENTATION PLAN

## EXECUTIVE SUMMARY

This document provides an in-depth, phase-by-phase implementation plan for building the course rating system (1-5 stars) on both Android (Kotlin + Jetpack Compose) and iOS (Swift + SwiftUI) platforms.

**Current State:**
- Both platforms: **0% complete** - No rating infrastructure exists
- Backend: **95% complete** - Fully functional REST API
- Frontend: **40% complete** - Display components exist

**Total Estimated Effort:**
- Android: **18-22 hours** (7 phases)
- iOS: **18-22 hours** (7 phases)
- Total: **36-44 hours** for both platforms

**Architecture Approach:**
- **Clean Architecture** with three layers: Data, Domain, Presentation
- **MVVM Pattern** with platform-specific state management
- **Repository Pattern** for data abstraction
- **Mapper Pattern** for DTO transformation

---

## 1. ARCHITECTURE OVERVIEW

### 1.1 Clean Architecture for Mobile

Clean Architecture separates concerns into three distinct layers, each with clear responsibilities and dependencies flowing inward:

```
┌─────────────────────────────────────────────────────────┐
│                   PRESENTATION LAYER                     │
│  ┌────────────┐  ┌──────────┐  ┌──────────────┐        │
│  │  ViewModel │  │ UI State │  │ UI Component │        │
│  │  (Logic)   │→ │ (Model)  │→ │ (Compose/UI) │        │
│  └──────┬─────┘  └──────────┘  └──────────────┘        │
│         │                                                │
│         │ Calls Repository Interface                    │
│         ▼                                                │
├─────────────────────────────────────────────────────────┤
│                    DOMAIN LAYER                          │
│  ┌───────────────┐      ┌─────────────────┐           │
│  │ Domain Models │      │ Repository      │           │
│  │ (Pure Data)   │      │ Interfaces      │           │
│  └───────────────┘      └─────────────────┘           │
│                                                          │
│         ▲ Implements Interface                          │
│         │                                                │
├─────────────────────────────────────────────────────────┤
│                     DATA LAYER                           │
│  ┌─────────┐  ┌────────┐  ┌───────────────┐           │
│  │   DTO   │→ │ Mapper │→ │  Repository   │           │
│  │(Network)│  │        │  │ Implementation │           │
│  └─────────┘  └────────┘  └───────┬───────┘           │
│                                    │                     │
│                            ┌───────▼────────┐           │
│                            │  API Service   │           │
│                            │  (Retrofit/    │           │
│                            │   URLSession)  │           │
│                            └────────────────┘           │
└─────────────────────────────────────────────────────────┘
```

**Why This Architecture?**

1. **Separation of Concerns**: Each layer has a single responsibility
2. **Testability**: Layers can be tested in isolation with mocks
3. **Maintainability**: Changes in one layer don't affect others
4. **Scalability**: Easy to add new features following the same pattern
5. **Independence**: UI, business logic, and data sources are decoupled

**Dependency Rule:**
- Presentation depends on Domain (not Data)
- Domain depends on nothing (pure business logic)
- Data depends on Domain (implements interfaces)

### 1.2 Data Flow & Transformations

**Complete Flow: User Taps Star → Database Update**

```
[User Action]
     ↓
[UI Component] (StarRatingInput)
     ↓ triggers event
[ViewModel] (RatingViewModel)
     ↓ calls repository method
[Repository Interface] (RatingRepository)
     ↓ implementation
[Repository Impl] (RemoteRatingRepository)
     ↓ creates request
[RatingRequest DTO] {user_id: 1, rating: 5}
     ↓ serializes to JSON
[API Service] (Retrofit/URLSession)
     ↓ HTTP POST
[Backend API] POST /courses/1/ratings
     ↓ processes
[Database] PostgreSQL
     ↓ responds
[RatingResponse DTO] {id: 42, course_id: 1, ...}
     ↓ deserializes from JSON
[Mapper] (RatingMapper)
     ↓ transforms
[Rating Domain Model] (clean, platform-agnostic)
     ↓ returns via Result<Rating>
[ViewModel] updates StateFlow/Published
     ↓ emits new state
[UI Component] recomposes/re-renders
     ↓
[User Sees Confirmation]
```

**Why the Mapper Layer?**

1. **Decoupling**: Changes to API response format don't affect domain logic
2. **Validation**: Transform and validate data at the boundary
3. **Naming Conventions**: Convert `snake_case` (API) to `camelCase` (mobile)
4. **Data Sanitization**: Remove nulls, apply defaults, normalize data
5. **Type Safety**: Ensure domain models have guaranteed non-null fields

**Example Transformation:**

```
API Response (DTO):
{
  "id": 42,
  "course_id": 1,
  "user_id": 123,
  "rating": 5,
  "created_at": "2025-01-06T10:30:00Z",
  "updated_at": "2025-01-06T10:30:00Z"
}

↓ Mapper transforms ↓

Domain Model:
Rating(
  id = 42,
  courseId = 1,
  userId = 123,
  rating = 5,
  createdAt = "2025-01-06T10:30:00Z",
  updatedAt = "2025-01-06T10:30:00Z"
)
```

### 1.3 State Management Strategy

#### Android: StateFlow + Sealed Classes

**Why StateFlow?**
- **Type-safe**: Compiler-checked state transitions
- **Lifecycle-aware**: Automatically cancels when ViewModel is cleared
- **Single source of truth**: One place to observe state changes
- **Coroutines integration**: Works seamlessly with suspend functions

**State Modeling with Sealed Classes:**

```
Concept: State as a Type Hierarchy

sealed class RatingUiState {
    object Idle : RatingUiState()
    object Loading : RatingUiState()
    data class Success(val rating: Rating) : RatingUiState()
    data class Error(val message: String) : RatingUiState()
}
```

**Why Sealed Classes?**
1. **Exhaustive when expressions**: Compiler ensures all states are handled
2. **Type safety**: Each state can carry different data
3. **Immutability**: States are immutable by default
4. **Clear semantics**: Explicit state naming

**ViewModel Pattern:**

```
Concept: ViewModel as State Manager

class RatingViewModel(
    private val repository: RatingRepository
) : ViewModel() {

    // Private mutable state
    private val _ratingState = MutableStateFlow<RatingUiState>(Idle)

    // Public immutable state
    val ratingState: StateFlow<RatingUiState> = _ratingState.asStateFlow()

    fun submitRating(courseId: Int, userId: Int, rating: Int) {
        viewModelScope.launch {
            _ratingState.value = Loading

            repository.createRating(courseId, userId, rating)
                .onSuccess { result ->
                    _ratingState.value = Success(result)
                }
                .onFailure { error ->
                    _ratingState.value = Error(error.message ?: "Unknown")
                }
        }
    }
}
```

**UI Observation Pattern:**

```
Concept: Composable Reacts to State Changes

@Composable
fun RatingScreen(viewModel: RatingViewModel) {
    val state by viewModel.ratingState.collectAsState()

    when (state) {
        is Idle -> { /* Show initial UI */ }
        is Loading -> { /* Show spinner */ }
        is Success -> { /* Show success message */ }
        is Error -> { /* Show error dialog */ }
    }
}
```

#### iOS: @Published + Combine

**Why @Published?**
- **Property wrapper**: Minimal boilerplate
- **Automatic observation**: SwiftUI automatically subscribes
- **Type-safe**: Compiler-checked
- **Combine integration**: Works with Combine operators

**State Modeling with Enums:**

```
Concept: State as an Enumeration

enum RatingState: Equatable {
    case idle
    case loading
    case success(Rating)
    case error(String)
}
```

**Why Enums?**
1. **Pattern matching**: Swift's switch ensures all cases handled
2. **Associated values**: Each case can carry different data
3. **Equatable conformance**: Easy state comparisons
4. **Swift native**: Idiomatic Swift pattern

**ViewModel Pattern:**

```
Concept: ObservableObject with @Published State

@MainActor
class RatingViewModel: ObservableObject {
    @Published var ratingState: RatingState = .idle
    @Published var userRating: Rating? = nil

    private let repository: RatingRepository

    func submitRating(courseId: Int, userId: Int, rating: Int) async {
        ratingState = .loading

        do {
            let result = try await repository.createRating(
                courseId: courseId,
                userId: userId,
                rating: rating
            )
            ratingState = .success(result)
            userRating = result
        } catch {
            ratingState = .error(error.localizedDescription)
        }
    }
}
```

**UI Observation Pattern:**

```
Concept: SwiftUI View Automatically Observes @Published

struct RatingView: View {
    @StateObject var viewModel = RatingViewModel()

    var body: some View {
        switch viewModel.ratingState {
        case .idle:
            IdleView()
        case .loading:
            ProgressView()
        case .success(let rating):
            SuccessView(rating: rating)
        case .error(let message):
            ErrorView(message: message)
        }
    }
}
```

### 1.4 Repository Pattern

**What is a Repository?**

A Repository is an abstraction that:
1. Hides data source details (network, database, cache)
2. Provides a clean API for data operations
3. Enables easy testing with mock implementations
4. Centralizes data access logic

**Interface Definition:**

```
Concept: Repository as a Contract

// Domain Layer (Android)
interface RatingRepository {
    suspend fun createRating(courseId: Int, userId: Int, rating: Int): Result<Rating>
    suspend fun getRatingStats(courseId: Int): Result<RatingStats>
    suspend fun getUserRating(courseId: Int, userId: Int): Result<Rating?>
    suspend fun updateRating(courseId: Int, userId: Int, rating: Int): Result<Rating>
    suspend fun deleteRating(courseId: Int, userId: Int): Result<Unit>
}

// Domain Layer (iOS)
protocol RatingRepository {
    func createRating(courseId: Int, userId: Int, rating: Int) async throws -> Rating
    func getRatingStats(courseId: Int) async throws -> RatingStats
    func getUserRating(courseId: Int, userId: Int) async throws -> Rating?
    func updateRating(courseId: Int, userId: Int, rating: Int) async throws -> Rating
    func deleteRating(courseId: Int, userId: Int) async throws
}
```

**Why Repository Pattern?**

1. **Testability**: ViewModels can be tested with mock repositories
2. **Flexibility**: Easy to switch between remote/local data sources
3. **Single Responsibility**: Repositories only handle data access
4. **Dependency Inversion**: ViewModel depends on interface, not implementation

**Implementation Structure:**

```
Concept: Repository Implementation Flow

RemoteRatingRepository
    ├── Holds reference to ApiService
    ├── Calls API methods (createRating, getRatingStats, etc.)
    ├── Handles HTTP responses
    ├── Uses Mapper to transform DTOs → Domain Models
    ├── Wraps results in Result<T>/throws
    └── Returns to ViewModel
```

---

## 2. ANDROID IMPLEMENTATION PLAN

### Phase A1: Foundation & Data Models (1-2 hours)

**Objective:** Establish the foundational data structures for the rating system.

#### A1.1: Create Rating DTOs

**Files to Create:**
- `data/entities/RatingDTO.kt`
- `data/entities/RatingStatsDTO.kt`
- `data/entities/RatingRequestDTO.kt`

**What are DTOs?**
Data Transfer Objects represent the exact structure of API responses/requests. They use GSON annotations for JSON serialization.

**RatingDTO Structure:**

```
Purpose: Map API response for a single rating

Fields:
- id: Int (Primary key from database)
- courseId: Int (Foreign key, maps from "course_id")
- userId: Int (User who rated, maps from "user_id")
- rating: Int (Value 1-5)
- createdAt: String (ISO 8601 timestamp, maps from "created_at")
- updatedAt: String (ISO 8601 timestamp, maps from "updated_at")

Annotations:
@SerializedName("course_id") - Maps snake_case to camelCase
```

**RatingStatsDTO Structure:**

```
Purpose: Map API response for aggregated rating statistics

Fields:
- averageRating: Double (0.0-5.0, maps from "average_rating")
- totalRatings: Int (Count of ratings, maps from "total_ratings")
- ratingDistribution: Map<String, Int>? (Histogram of ratings 1-5)

Note: ratingDistribution keys are Strings ("1", "2", etc.) from JSON
```

**RatingRequestDTO Structure:**

```
Purpose: Map request body for creating/updating ratings

Fields:
- userId: Int (User creating rating, maps to "user_id")
- rating: Int (Value 1-5)

Used for: POST and PUT endpoints
```

#### A1.2: Update Existing CourseDTO

**File to Modify:**
- `data/entities/CourseDTO.kt`

**Fields to Add:**

```
averageRating: Double? = null
totalRatings: Int? = null

Reason: Backend now includes rating stats in course list responses
Nullable: Yes, because older API responses might not include these fields
```

#### A1.3: Create Domain Models

**Files to Create:**
- `domain/models/Rating.kt`
- `domain/models/RatingStats.kt`

**What are Domain Models?**
Pure Kotlin/Swift data classes representing business entities. No serialization annotations, no platform-specific code. Can include business logic methods.

**Rating Domain Model:**

```
Purpose: Clean representation of a rating

data class Rating(
    val id: Int,
    val courseId: Int,
    val userId: Int,
    val rating: Int,  // Always 1-5, validated
    val createdAt: String,
    val updatedAt: String
)

Why separate from DTO?
- No GSON annotations (cleaner)
- Can add validation methods (e.g., isValid())
- Can add business logic (e.g., isRecent())
- Immutable by design
```

**RatingStats Domain Model:**

```
Purpose: Aggregated statistics about course ratings

data class RatingStats(
    val averageRating: Double,  // 0.0-5.0
    val totalRatings: Int,
    val ratingDistribution: Map<Int, Int> = emptyMap()  // Keys are Ints (1-5)
)

Note: Distribution map uses Int keys (converted from String in DTO)
```

#### A1.4: Update Course Domain Model

**File to Modify:**
- `domain/models/Course.kt`

**Fields to Add:**

```
averageRating: Double = 0.0
totalRatings: Int = 0

Defaults: Provide sensible defaults (0) instead of nulls
Reason: Simplifies UI logic (no null checks needed)
```

#### A1.5: Create Mappers

**Files to Create:**
- `data/mappers/RatingMapper.kt`

**What is a Mapper?**
An object that transforms DTOs to Domain Models. Centralizes transformation logic, handles type conversions, applies defaults.

**RatingMapper Functions:**

```
object RatingMapper {

    fun toDomain(dto: RatingDTO): Rating
    Purpose: Single DTO → Domain
    Logic: Direct field mapping with camelCase conversion

    fun toDomainList(dtoList: List<RatingDTO>): List<Rating>
    Purpose: Batch transformation
    Logic: Map over list calling toDomain()

    fun statsToDomain(dto: RatingStatsDTO): RatingStats
    Purpose: Stats DTO → Stats Domain
    Logic: Convert String keys to Int keys in distribution map

    Key Transformation:
    dto.ratingDistribution?.mapKeys { it.key.toInt() } ?: emptyMap()
}
```

**Why Object (Singleton)?**
- No state needed (stateless functions)
- Single instance shared across app
- Simple to test

#### A1.6: Update CourseMapper

**File to Modify:**
- `data/mappers/CourseMapper.kt`

**Mapping to Add:**

```
In toDomain(dto: CourseDTO):

averageRating = dto.averageRating ?: 0.0,
totalRatings = dto.totalRatings ?: 0

Elvis operator: Provides default if null
```

**Phase A1 Deliverables:**
- [ ] 3 new DTO classes
- [ ] 2 new Domain model classes
- [ ] 1 updated CourseDTO
- [ ] 1 updated Course domain model
- [ ] 1 new RatingMapper
- [ ] 1 updated CourseMapper

**Dependencies:** None (foundation phase)

**Testing:** Unit tests for mappers (DTO → Domain transformations)

---

### Phase A2: Network & Repository Layer (2-3 hours)

**Objective:** Integrate with Backend API and abstract data access.

#### A2.1: Update API Service

**File to Modify:**
- `data/network/ApiService.kt`

**Endpoints to Add:**

```
1. @POST("courses/{courseId}/ratings")
   suspend fun createRating(
       @Path("courseId") courseId: Int,
       @Body request: RatingRequestDTO
   ): Response<RatingDTO>

   Purpose: Create or update user's rating
   Returns: 201 Created with rating object

2. @GET("courses/{courseId}/ratings")
   suspend fun getCourseRatings(
       @Path("courseId") courseId: Int
   ): Response<List<RatingDTO>>

   Purpose: List all ratings for a course
   Returns: 200 OK with rating array

3. @GET("courses/{courseId}/ratings/stats")
   suspend fun getRatingStats(
       @Path("courseId") courseId: Int
   ): Response<RatingStatsDTO>

   Purpose: Get aggregated statistics
   Returns: 200 OK with stats object

4. @GET("courses/{courseId}/ratings/user/{userId}")
   suspend fun getUserRating(
       @Path("courseId") courseId: Int,
       @Path("userId") userId: Int
   ): Response<RatingDTO>

   Purpose: Check if user has rated course
   Returns: 200 OK if rated, 404 if not

5. @PUT("courses/{courseId}/ratings/{userId}")
   suspend fun updateRating(
       @Path("courseId") courseId: Int,
       @Path("userId") userId: Int,
       @Body request: RatingRequestDTO
   ): Response<RatingDTO>

   Purpose: Update existing rating
   Returns: 200 OK with updated rating

6. @DELETE("courses/{courseId}/ratings/{userId}")
   suspend fun deleteRating(
       @Path("courseId") courseId: Int,
       @Path("userId") userId: Int
   ): Response<Unit>

   Purpose: Soft delete rating
   Returns: 204 No Content
```

**Why suspend Functions?**
- Coroutine support: Can be called from coroutine scope
- Non-blocking: Doesn't block main thread
- Sequential code style: Looks like synchronous code

**Why Response<T>?**
- Access to HTTP status codes
- Distinguish between success (200-299) and error responses
- Access to headers if needed

#### A2.2: Create Repository Interface

**File to Create:**
- `domain/repositories/RatingRepository.kt`

**Interface Definition:**

```
interface RatingRepository {

    suspend fun createRating(
        courseId: Int,
        userId: Int,
        rating: Int
    ): Result<Rating>

    suspend fun getCourseRatings(
        courseId: Int
    ): Result<List<Rating>>

    suspend fun getRatingStats(
        courseId: Int
    ): Result<RatingStats>

    suspend fun getUserRating(
        courseId: Int,
        userId: Int
    ): Result<Rating?>

    suspend fun updateRating(
        courseId: Int,
        userId: Int,
        rating: Int
    ): Result<Rating>

    suspend fun deleteRating(
        courseId: Int,
        userId: Int
    ): Result<Unit>
}
```

**Why Result<T>?**
- Type-safe error handling
- Forces caller to handle both success and failure
- No exceptions thrown (except for truly exceptional cases)
- Clear API: Result.success(data) or Result.failure(exception)

**Why nullable Rating? in getUserRating?**
- 404 from API means "not found" not "error"
- null represents "user hasn't rated" (valid state)
- Result<Rating?> distinguishes between:
  - Success(null) = user hasn't rated (200 or 404)
  - Success(Rating) = user has rated (200)
  - Failure(exception) = network error, parsing error, etc.

#### A2.3: Implement Repository

**File to Create:**
- `data/repositories/RemoteRatingRepository.kt`

**Implementation Structure:**

```
class RemoteRatingRepository(
    private val apiService: ApiService
) : RatingRepository {

    override suspend fun createRating(...): Result<Rating> {
        return try {
            // 1. Create request DTO
            val request = RatingRequestDTO(userId, rating)

            // 2. Call API
            val response = apiService.createRating(courseId, request)

            // 3. Check if successful
            if (response.isSuccessful && response.body() != null) {
                // 4. Map DTO to Domain
                val rating = RatingMapper.toDomain(response.body()!!)
                // 5. Return success
                Result.success(rating)
            } else {
                // 6. Return failure with error
                Result.failure(Exception("Failed: ${response.code()}"))
            }
        } catch (e: Exception) {
            // 7. Catch network/parsing errors
            Result.failure(e)
        }
    }

    // Similar pattern for other methods...
}
```

**Error Handling Strategy:**

1. **Network Errors**: Caught by try-catch (IOException, etc.)
2. **HTTP Errors**: Checked with response.isSuccessful
3. **Parsing Errors**: Caught by try-catch (JsonParseException, etc.)
4. **Null Body**: Checked with response.body() != null

**Special Case: getUserRating**

```
Handle 404 as "not found" not "error":

when {
    response.isSuccessful && response.body() != null -> {
        Result.success(RatingMapper.toDomain(response.body()!!))
    }
    response.code() == 404 -> {
        Result.success(null)  // User hasn't rated (valid state)
    }
    else -> {
        Result.failure(Exception("Error: ${response.code()}"))
    }
}
```

#### A2.4: Update Dependency Injection

**File to Modify:**
- `di/AppModule.kt`

**Provider to Add:**

```
@Provides
@Singleton
fun provideRatingRepository(
    apiService: ApiService
): RatingRepository {
    return RemoteRatingRepository(apiService)
}

Purpose: Inject repository into ViewModels
Scope: Singleton (single instance app-wide)
```

**Why Dependency Injection?**
1. **Testability**: Can inject mock repositories in tests
2. **Flexibility**: Easy to swap implementations
3. **Lifecycle Management**: DI framework handles instance lifecycle
4. **Decoupling**: ViewModels don't create their own dependencies

**Phase A2 Deliverables:**
- [ ] 6 new API endpoints in ApiService
- [ ] 1 new RatingRepository interface
- [ ] 1 new RemoteRatingRepository implementation
- [ ] 1 updated AppModule with repository provider

**Dependencies:** Phase A1 (needs DTOs, Domain models, Mappers)

**Testing:**
- Repository unit tests with mocked ApiService
- Test success cases, error cases, edge cases (null, 404, etc.)

---

### Phase A3: ViewModel & State Management (2-3 hours)

**Objective:** Implement business logic and state management for rating features.

#### A3.1: Define UI State Models

**File to Create:**
- `presentation/rating/state/RatingUiState.kt`

**State Hierarchy:**

```
sealed class RatingUiState {
    object Idle : RatingUiState()
    object Loading : RatingUiState()
    data class Success(val rating: Rating) : RatingUiState()
    data class Error(val message: String) : RatingUiState()
}

Purpose: Represent all possible states of a rating operation

States:
- Idle: Initial state, no operation in progress
- Loading: API call in progress, show spinner
- Success: Operation completed, show result
- Error: Operation failed, show error message

Why sealed class?
- Exhaustive when expressions (compiler-checked)
- Type-safe state data (Success carries Rating, Error carries message)
- Immutable (cannot be subclassed outside this file)
```

**Additional State Models:**

```
sealed class RatingStatsUiState {
    object Loading : RatingStatsUiState()
    data class Success(val stats: RatingStats) : RatingStatsUiState()
    data class Error(val message: String) : RatingStatsUiState()
}

Purpose: Separate state for stats loading (independent of user rating)
```

#### A3.2: Define UI Events

**File to Create:**
- `presentation/rating/state/RatingUiEvent.kt`

**Event Hierarchy:**

```
sealed class RatingUiEvent {
    data class LoadRatings(val courseId: Int) : RatingUiEvent()
    data class SubmitRating(
        val courseId: Int,
        val userId: Int,
        val rating: Int
    ) : RatingUiEvent()
    data class UpdateRating(
        val courseId: Int,
        val userId: Int,
        val rating: Int
    ) : RatingUiEvent()
    data class DeleteRating(
        val courseId: Int,
        val userId: Int
    ) : RatingUiEvent()
    object ClearError : RatingUiEvent()
}

Purpose: Represent user actions that trigger state changes

Why events?
- MVI pattern: User intent → Event → State change
- Centralized handling: All events processed in one place
- Trackable: Easy to log user actions
- Testable: Can test event → state transitions
```

#### A3.3: Create RatingViewModel

**File to Create:**
- `presentation/rating/viewmodel/RatingViewModel.kt`

**ViewModel Structure:**

```
@HiltViewModel  // If using Hilt DI
class RatingViewModel @Inject constructor(
    private val ratingRepository: RatingRepository
) : ViewModel() {

    // Private mutable state (internal)
    private val _ratingState = MutableStateFlow<RatingUiState>(Idle)
    private val _statsState = MutableStateFlow<RatingStatsUiState>(Loading)
    private val _userRating = MutableStateFlow<Rating?>(null)

    // Public immutable state (external observers)
    val ratingState: StateFlow<RatingUiState> = _ratingState.asStateFlow()
    val statsState: StateFlow<RatingStatsUiState> = _statsState.asStateFlow()
    val userRating: StateFlow<Rating?> = _userRating.asStateFlow()

    // ... methods below
}
```

**Why separate mutable/immutable StateFlows?**
- Encapsulation: External code can't modify state
- Single source of truth: Only ViewModel can update state
- Unidirectional data flow: State flows one direction (ViewModel → UI)

**ViewModel Methods:**

```
1. loadRatingStats(courseId: Int)
   Purpose: Fetch aggregated statistics for course

   Implementation:
   fun loadRatingStats(courseId: Int) {
       viewModelScope.launch {
           _statsState.value = RatingStatsUiState.Loading

           ratingRepository.getRatingStats(courseId)
               .onSuccess { stats ->
                   _statsState.value = RatingStatsUiState.Success(stats)
               }
               .onFailure { error ->
                   _statsState.value = RatingStatsUiState.Error(
                       error.message ?: "Failed to load stats"
                   )
               }
       }
   }

   Why viewModelScope?
   - Automatically cancelled when ViewModel is cleared
   - Tied to ViewModel lifecycle
   - Prevents memory leaks

2. loadUserRating(courseId: Int, userId: Int)
   Purpose: Check if user has already rated course

   Implementation:
   fun loadUserRating(courseId: Int, userId: Int) {
       viewModelScope.launch {
           ratingRepository.getUserRating(courseId, userId)
               .onSuccess { rating ->
                   _userRating.value = rating  // Can be null
               }
               .onFailure { error ->
                   _userRating.value = null
                   // Silently fail - user hasn't rated
               }
       }
   }

   Why silent failure?
   - 404 is expected (user hasn't rated)
   - Don't show error to user
   - Just set userRating to null

3. submitRating(courseId: Int, userId: Int, rating: Int)
   Purpose: Create or update user's rating

   Implementation:
   fun submitRating(courseId: Int, userId: Int, rating: Int) {
       viewModelScope.launch {
           _ratingState.value = RatingUiState.Loading

           // Decide: create or update?
           val result = if (_userRating.value != null) {
               ratingRepository.updateRating(courseId, userId, rating)
           } else {
               ratingRepository.createRating(courseId, userId, rating)
           }

           result
               .onSuccess { ratingResult ->
                   _ratingState.value = RatingUiState.Success(ratingResult)
                   _userRating.value = ratingResult
                   // Reload stats to get updated average
                   loadRatingStats(courseId)
               }
               .onFailure { error ->
                   _ratingState.value = RatingUiState.Error(
                       error.message ?: "Failed to submit rating"
                   )
               }
       }
   }

   Why reload stats after submit?
   - Average rating changes when user rates
   - Stats should reflect new rating
   - Keep UI in sync with backend

4. deleteRating(courseId: Int, userId: Int)
   Purpose: Remove user's rating

   Implementation:
   fun deleteRating(courseId: Int, userId: Int) {
       viewModelScope.launch {
           _ratingState.value = RatingUiState.Loading

           ratingRepository.deleteRating(courseId, userId)
               .onSuccess {
                   _userRating.value = null
                   _ratingState.value = RatingUiState.Idle
                   // Reload stats
                   loadRatingStats(courseId)
               }
               .onFailure { error ->
                   _ratingState.value = RatingUiState.Error(
                       error.message ?: "Failed to delete rating"
                   )
               }
       }
   }

5. resetState()
   Purpose: Clear error/success states

   Implementation:
   fun resetState() {
       _ratingState.value = RatingUiState.Idle
   }
```

#### A3.4: Update CourseListViewModel

**File to Modify:**
- `presentation/courses/viewmodel/CourseListViewModel.kt`

**No changes needed!**

Reason: CourseDTO and Course domain model already include rating fields from Phase A1. The existing ViewModel will automatically expose these fields.

**Phase A3 Deliverables:**
- [ ] 1 new RatingUiState sealed class
- [ ] 1 new RatingStatsUiState sealed class
- [ ] 1 new RatingUiEvent sealed class
- [ ] 1 new RatingViewModel with 5 methods

**Dependencies:** Phase A2 (needs Repository)

**Testing:**
- ViewModel unit tests with mocked repository
- Test state transitions: Idle → Loading → Success/Error
- Test event handling
- Test coroutine cancellation

---

### Phase A4: Display UI Components (1-2 hours)

**Objective:** Create read-only components to display ratings.

#### A4.1: Create StarRatingDisplay Composable

**File to Create:**
- `presentation/components/StarRatingDisplay.kt`

**Component Specification:**

```
@Composable
fun StarRatingDisplay(
    rating: Double,          // 0.0 - 5.0
    totalRatings: Int = 0,   // Count of ratings
    showCount: Boolean = false,
    size: Dp = 20.dp,        // Star size
    modifier: Modifier = Modifier
)

Purpose: Read-only display of average rating with stars

Visual Output:
★★★★☆ (42)
```

**Implementation Details:**

```
Star Rendering Logic:
- For rating 4.5:
  - Stars 1-4: Filled star icon (Icons.Filled.Star)
  - Star 5: Outline star icon (Icons.Outlined.Star)

- Use repeat(5) to render 5 stars
- Calculate: if (index + 1 <= floor(rating)) filled else outlined

Colors:
- Filled star: Color(0xFFFFD700) // Gold
- Outline star: Color(0xFFFFD700) // Same gold
- Gray outline: Color(0xFFE0E0E0) for empty

Layout:
Row(
    horizontalArrangement = Arrangement.Start,
    verticalAlignment = Alignment.CenterVertically
) {
    // 5 stars with 4dp spacing
    repeat(5) { index ->
        Icon(...)
    }

    if (showCount && totalRatings > 0) {
        Spacer(width = 8.dp)
        Text("($totalRatings)")
    }
}
```

**Accessibility:**

```
contentDescription = "$rating stars out of 5"
semantics {
    contentDescription = "$rating stars out of 5 based on $totalRatings ratings"
}
```

**Why this Component?**
- **Reusability**: Used in CourseCard, CourseDetail, etc.
- **Consistency**: Same visual across app
- **Simplicity**: No interaction, just display
- **Composability**: Easy to embed in other composables

#### A4.2: Update CourseCard Component

**File to Modify:**
- `presentation/courses/components/CourseCard.kt`

**Integration:**

```
Add to CourseCard composable:

Column(modifier = Modifier.padding(12.dp)) {
    Text(course.name)
    Text(course.description)

    // NEW: Rating display
    Spacer(modifier = Modifier.height(8.dp))
    StarRatingDisplay(
        rating = course.averageRating,
        totalRatings = course.totalRatings,
        showCount = true,
        size = 16.dp
    )
}

Placement: Below description, above any action buttons
```

**Visual Layout:**

```
┌───────────────────────────────┐
│   [Course Thumbnail]          │
│                               │
├───────────────────────────────┤
│ Course Name                   │
│ Course description text...    │
│                               │
│ ★★★★☆ (42)                    │  ← NEW
└───────────────────────────────┘
```

**Phase A4 Deliverables:**
- [ ] 1 new StarRatingDisplay composable
- [ ] 1 updated CourseCard with rating display

**Dependencies:** Phase A1 (Course model has rating fields)

**Testing:**
- Compose UI tests for StarRatingDisplay
- Test different ratings: 0.0, 2.5, 5.0
- Test with/without count display
- Accessibility tests (TalkBack)

---

### Phase A5: Interactive UI Components (2-3 hours)

**Objective:** Create interactive components for submitting ratings.

#### A5.1: Create RatingInput Composable

**File to Create:**
- `presentation/components/RatingInput.kt`

**Component Specification:**

```
@Composable
fun RatingInput(
    currentRating: Int,      // 0-5 (0 = not rated)
    onRatingChanged: (Int) -> Unit,
    enabled: Boolean = true,
    size: Dp = 32.dp,
    modifier: Modifier = Modifier
)

Purpose: Interactive star selector for user to rate
```

**Implementation Details:**

```
State Management:
var hoverValue by remember { mutableStateOf(0) }

Note: "Hover" on mobile = pressed state
Since Compose doesn't have true hover on mobile,
this represents the "about to tap" preview.

Star Rendering:
repeat(5) { index ->
    val starNumber = index + 1
    val isSelected = starNumber <= (hoverValue.takeIf { it > 0 } ?: currentRating)

    Icon(
        imageVector = if (isSelected) Icons.Filled.Star else Icons.Outlined.Star,
        tint = if (isSelected) Color(0xFFFFD700) else Color.Gray,
        modifier = Modifier
            .size(size)
            .clickable(enabled = enabled) {
                onRatingChanged(starNumber)
            }
            .padding(4.dp)
    )
}

Interaction:
- Tap: Immediately select rating
- Scale animation on press (optional)
- Haptic feedback (optional)
```

**Touch Feedback:**

```
Scale animation on press:

var pressed by remember { mutableStateOf(false) }

Icon(
    modifier = Modifier
        .scale(if (pressed) 1.1f else 1.0f)
        .pointerInput(Unit) {
            detectTapGestures(
                onPress = {
                    pressed = true
                    tryAwaitRelease()
                    pressed = false
                },
                onTap = { onRatingChanged(starNumber) }
            )
        }
)
```

**Haptic Feedback:**

```
val haptics = LocalHapticFeedback.current

clickable {
    haptics.performHapticFeedback(HapticFeedbackType.LightImpact)
    onRatingChanged(starNumber)
}
```

**Accessibility:**

```
semantics {
    role = Role.RadioButton
    stateDescription = if (currentRating == starNumber) "Selected" else ""
    onClick {
        onRatingChanged(starNumber)
        true
    }
}
```

**Why Interactive Component?**
- **User Input**: Allows rating submission
- **Immediate Feedback**: Stars update as user taps
- **Clear Intent**: Visual state shows selected rating
- **Accessible**: Works with TalkBack

#### A5.2: Create RatingBottomSheet

**File to Create:**
- `presentation/rating/components/RatingBottomSheet.kt`

**Component Specification:**

```
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RatingBottomSheet(
    courseName: String,
    currentRating: Int,            // User's existing rating (0 if none)
    onRatingSubmit: (Int) -> Unit,
    onDismiss: () -> Unit,
    onDelete: (() -> Unit)? = null, // Only if user has existing rating
    isLoading: Boolean = false,
    error: String? = null
)

Purpose: Modal sheet for submitting/editing ratings
```

**Layout Structure:**

```
ModalBottomSheet(
    onDismissRequest = onDismiss
) {
    Column(padding = 24.dp) {

        // Header
        Text(
            text = "Rate Course",
            style = MaterialTheme.typography.headlineSmall
        )

        // Course name
        Text(
            text = courseName,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        Spacer(24.dp)

        // Rating input
        var selectedRating by remember { mutableStateOf(currentRating) }

        RatingInput(
            currentRating = selectedRating,
            onRatingChanged = { selectedRating = it },
            enabled = !isLoading,
            size = 48.dp  // Large for easy tapping
        )

        // Selected rating text
        if (selectedRating > 0) {
            Text("$selectedRating star${if (selectedRating > 1) "s" else ""}")
        }

        // Error message
        if (error != null) {
            Card(colors = errorColors) {
                Text(error)
            }
        }

        Spacer(24.dp)

        // Actions
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {

            // Delete button (if editing)
            if (onDelete != null) {
                OutlinedButton(onClick = onDelete) {
                    Text("Delete")
                }
            }

            // Submit button
            Button(
                onClick = { onRatingSubmit(selectedRating) },
                enabled = !isLoading && selectedRating > 0
            ) {
                if (isLoading) {
                    CircularProgressIndicator(size = 20.dp)
                } else {
                    Text(if (currentRating > 0) "Update" else "Submit")
                }
            }
        }
    }
}
```

**State Handling:**

```
The sheet is controlled by parent composable:

var showSheet by remember { mutableStateOf(false) }

Button(onClick = { showSheet = true }) {
    Text("Rate This Course")
}

if (showSheet) {
    RatingBottomSheet(
        courseName = course.name,
        currentRating = userRating?.rating ?: 0,
        onRatingSubmit = { rating ->
            viewModel.submitRating(courseId, userId, rating)
        },
        onDismiss = { showSheet = false },
        isLoading = ratingState is RatingUiState.Loading,
        error = (ratingState as? RatingUiState.Error)?.message
    )
}
```

**Auto-dismiss on Success:**

```
LaunchedEffect(ratingState) {
    if (ratingState is RatingUiState.Success) {
        showSheet = false
        viewModel.resetState()
    }
}
```

**Why Bottom Sheet?**
- **Native Pattern**: Familiar Android UX
- **Focus**: Dims background, focuses user attention
- **Dismissible**: Swipe down to cancel
- **Keyboard Friendly**: Appears over keyboard if needed

**Phase A5 Deliverables:**
- [ ] 1 new RatingInput composable
- [ ] 1 new RatingBottomSheet composable

**Dependencies:** Phase A3 (needs RatingViewModel state)

**Testing:**
- Compose UI tests for RatingInput (tap interaction)
- Test RatingBottomSheet show/hide
- Test submit/delete flows
- Accessibility tests

---

### Phase A6: Screens & Integration (3-4 hours)

**Objective:** Create full screens and integrate all components.

#### A6.1: Create CourseDetailScreen

**File to Create:**
- `presentation/coursedetail/screen/CourseDetailScreen.kt`

**Screen Structure:**

```
@Composable
fun CourseDetailScreen(
    courseId: Int,
    userId: Int,  // From auth context
    ratingViewModel: RatingViewModel = hiltViewModel()
) {
    // State collection
    val statsState by ratingViewModel.statsState.collectAsState()
    val userRating by ratingViewModel.userRating.collectAsState()
    val ratingState by ratingViewModel.ratingState.collectAsState()

    var showRatingSheet by remember { mutableStateOf(false) }

    // Load data on mount
    LaunchedEffect(courseId) {
        ratingViewModel.loadRatingStats(courseId)
        ratingViewModel.loadUserRating(courseId, userId)
    }

    // Auto-dismiss sheet on success
    LaunchedEffect(ratingState) {
        if (ratingState is RatingUiState.Success) {
            showRatingSheet = false
            ratingViewModel.resetState()
        }
    }

    // ... UI below
}
```

**Screen Layout:**

```
Scaffold(
    topBar = {
        TopAppBar(title = { Text("Course Details") })
    }
) { padding ->

    Column(modifier = Modifier.padding(padding)) {

        // Course header (thumbnail, title, description)
        // ... existing course info

        // Rating section
        Card(modifier = Modifier.padding(16.dp)) {
            Column(modifier = Modifier.padding(16.dp)) {

                Text(
                    text = "Course Rating",
                    style = MaterialTheme.typography.titleMedium
                )

                Spacer(12.dp)

                // Stats display
                when (val state = statsState) {
                    is RatingStatsUiState.Loading -> {
                        CircularProgressIndicator()
                    }
                    is RatingStatsUiState.Success -> {
                        StarRatingDisplay(
                            rating = state.stats.averageRating,
                            totalRatings = state.stats.totalRatings,
                            showCount = true,
                            size = 24.dp
                        )

                        Spacer(16.dp)

                        // Rate button
                        Button(
                            onClick = { showRatingSheet = true },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                if (userRating != null) "Update Your Rating"
                                else "Rate This Course"
                            )
                        }
                    }
                    is RatingStatsUiState.Error -> {
                        Text(
                            text = state.message,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                }
            }
        }

        // Course content (lessons, classes, etc.)
        // ... existing course content
    }

    // Rating bottom sheet
    if (showRatingSheet) {
        RatingBottomSheet(
            courseName = "Course Name",  // From parent
            currentRating = userRating?.rating ?: 0,
            onRatingSubmit = { rating ->
                ratingViewModel.submitRating(courseId, userId, rating)
            },
            onDismiss = { showRatingSheet = false },
            onDelete = if (userRating != null) {
                { ratingViewModel.deleteRating(courseId, userId) }
            } else null,
            isLoading = ratingState is RatingUiState.Loading,
            error = (ratingState as? RatingUiState.Error)?.message
        )
    }
}
```

**Visual Layout:**

```
┌───────────────────────────────┐
│ ← Course Details              │  TopAppBar
├───────────────────────────────┤
│                               │
│  [Course Thumbnail]           │
│                               │
│  Course Title                 │
│  Course description...        │
│                               │
├───────────────────────────────┤
│  Course Rating                │  Card
│  ★★★★☆ (42)                   │
│                               │
│  [Rate This Course Button]    │
├───────────────────────────────┤
│                               │
│  Lessons                      │
│  • Lesson 1                   │
│  • Lesson 2                   │
│  ...                          │
└───────────────────────────────┘
```

#### A6.2: Add Navigation

**File to Modify:**
- `presentation/navigation/NavGraph.kt` (or wherever navigation is defined)

**Route to Add:**

```
composable(
    route = "courseDetail/{courseId}",
    arguments = listOf(
        navArgument("courseId") { type = NavType.IntType }
    )
) { backStackEntry ->
    val courseId = backStackEntry.arguments?.getInt("courseId")

    CourseDetailScreen(
        courseId = courseId ?: 0,
        userId = /* Get from auth context */
    )
}

Navigate from CourseCard:

CourseCard(
    course = course,
    onClick = {
        navController.navigate("courseDetail/${course.id}")
    }
)
```

#### A6.3: Optional: Rating Distribution Chart

**File to Create (Optional):**
- `presentation/components/RatingDistributionChart.kt`

**Purpose:** Visual bar chart showing rating distribution (1★: 5, 2★: 10, etc.)

**Layout:**

```
Column {
    Text("Rating Distribution")

    [5, 4, 3, 2, 1].forEach { stars ->
        Row {
            Text("$stars ★")

            // Bar
            Box(
                modifier = Modifier
                    .fillMaxWidth(percentage)
                    .height(20.dp)
                    .background(Color.Gold)
            )

            Text("${count}")
        }
    }
}
```

**Phase A6 Deliverables:**
- [ ] 1 new CourseDetailScreen
- [ ] Navigation integration
- [ ] (Optional) RatingDistributionChart

**Dependencies:** Phase A5 (needs all UI components)

**Testing:**
- UI tests for CourseDetailScreen
- Test navigation flow
- Test rating submission flow
- Test error handling

---

### Phase A7: Testing (2-3 hours)

**Objective:** Ensure all components work correctly.

#### A7.1: Unit Tests

**Files to Create:**
- `test/.../RatingMapperTest.kt`
- `test/.../RemoteRatingRepositoryTest.kt`
- `test/.../RatingViewModelTest.kt`

**RatingMapper Tests:**

```
Test Cases:
1. DTO to Domain transformation preserves all fields
2. Stats DTO converts String keys to Int keys
3. Null distribution map returns empty map
4. List mapping handles empty lists
5. List mapping handles large lists
```

**Repository Tests:**

```
Test Cases (with MockK):
1. createRating success returns Success(Rating)
2. createRating failure returns Failure(Exception)
3. getUserRating 404 returns Success(null)
4. getUserRating 200 returns Success(Rating)
5. getRatingStats success maps DTO correctly
6. Network error caught and wrapped in Failure
```

**ViewModel Tests:**

```
Test Cases:
1. submitRating updates state: Idle → Loading → Success
2. submitRating failure updates state: Idle → Loading → Error
3. deleteRating clears userRating
4. loadRatingStats updates statsState
5. Coroutine cancellation doesn't leak
```

#### A7.2: Compose UI Tests

**Files to Create:**
- `androidTest/.../StarRatingDisplayTest.kt`
- `androidTest/.../RatingInputTest.kt`
- `androidTest/.../CourseDetailScreenTest.kt`

**StarRatingDisplay Tests:**

```
Test Cases:
1. Displays correct number of filled stars
2. Shows rating count when requested
3. Accessibility label is correct
4. Renders with different sizes
```

**RatingInput Tests:**

```
Test Cases:
1. Tapping star calls onRatingChanged
2. Disabled state doesn't respond to taps
3. All 5 stars are tappable
4. Selected state is visually indicated
```

#### A7.3: Integration Tests

**Test Scenario: Complete Rating Flow**

```
Given: User on CourseDetailScreen
When: User taps "Rate This Course"
Then: Bottom sheet appears

When: User taps 5th star
And: User taps "Submit"
Then: Loading indicator appears
And: Bottom sheet dismisses
And: Rating updates to 5 stars
And: Average rating updates
```

**Phase A7 Deliverables:**
- [ ] Unit tests for Mapper, Repository, ViewModel
- [ ] Compose UI tests for components
- [ ] Integration tests for full flows

**Dependencies:** All previous phases

**Test Coverage Goal:** 80%+ for business logic

---

## 3. IOS IMPLEMENTATION PLAN

### Phase I1: Foundation & Data Models (1-2 hours)

**Objective:** Establish foundational data structures for iOS.

#### I1.1: Create Rating DTOs

**Files to Create:**
- `Data/Entities/RatingDTO.swift`
- `Data/Entities/RatingStatsDTO.swift`
- `Data/Entities/RatingRequestDTO.swift`

**What are DTOs in Swift?**
Swift structs conforming to `Codable` protocol for automatic JSON encoding/decoding. Use `CodingKeys` for snake_case → camelCase mapping.

**RatingDTO Structure:**

```
struct RatingDTO: Codable {
    let id: Int
    let courseId: Int
    let userId: Int
    let rating: Int          // 1-5
    let createdAt: String    // ISO 8601
    let updatedAt: String    // ISO 8601

    enum CodingKeys: String, CodingKey {
        case id
        case courseId = "course_id"
        case userId = "user_id"
        case rating
        case createdAt = "created_at"
        case updatedAt = "updated_at"
    }
}

Purpose: Map JSON response to Swift struct
```

**Why CodingKeys?**
- Backend uses snake_case: `course_id`
- Swift uses camelCase: `courseId`
- CodingKeys maps between conventions
- Codable uses these keys for encoding/decoding

**RatingStatsDTO Structure:**

```
struct RatingStatsDTO: Codable {
    let averageRating: Double
    let totalRatings: Int
    let ratingDistribution: [String: Int]?

    enum CodingKeys: String, CodingKey {
        case averageRating = "average_rating"
        case totalRatings = "total_ratings"
        case ratingDistribution = "rating_distribution"
    }
}

Note: ratingDistribution keys are Strings from JSON
```

**RatingRequestDTO Structure:**

```
struct RatingRequestDTO: Codable {
    let userId: Int
    let rating: Int

    enum CodingKeys: String, CodingKey {
        case userId = "user_id"
        case rating
    }
}

Used for: POST and PUT request bodies
```

#### I1.2: Update CourseDTO

**File to Modify:**
- `Data/Entities/CourseDTO.swift`

**Properties to Add:**

```
let averageRating: Double?
let totalRatings: Int?

Add to CodingKeys:
case averageRating = "average_rating"
case totalRatings = "total_ratings"

Optional: Backend might not always include these fields
```

#### I1.3: Create Domain Models

**Files to Create:**
- `Domain/Models/Rating.swift`
- `Domain/Models/RatingStats.swift`

**Rating Domain Model:**

```
struct Rating: Identifiable, Equatable {
    let id: Int
    let courseId: Int
    let userId: Int
    let rating: Int          // 1-5
    let createdAt: String
    let updatedAt: String
}

Why Identifiable?
- SwiftUI requires Identifiable for List items
- Provides id property for unique identification

Why Equatable?
- Enables == comparisons
- Required for some SwiftUI optimizations
```

**RatingStats Domain Model:**

```
struct RatingStats: Equatable {
    let averageRating: Double
    let totalRatings: Int
    let ratingDistribution: [Int: Int]  // Keys are Ints (1-5)

    static let empty = RatingStats(
        averageRating: 0.0,
        totalRatings: 0,
        ratingDistribution: [:]
    )
}

Why static empty?
- Convenient default value
- Useful for initial state
```

#### I1.4: Update Course Domain Model

**File to Modify:**
- `Domain/Models/Course.swift`

**Properties to Add:**

```
let averageRating: Double
let totalRatings: Int

Default values in init:
init(..., averageRating: Double = 0.0, totalRatings: Int = 0) {
    self.averageRating = averageRating
    self.totalRatings = totalRatings
}
```

#### I1.5: Create Mappers

**Files to Create:**
- `Data/Mapper/RatingMapper.swift`

**RatingMapper Structure:**

```
enum RatingMapper {

    static func toDomain(dto: RatingDTO) -> Rating {
        Rating(
            id: dto.id,
            courseId: dto.courseId,
            userId: dto.userId,
            rating: dto.rating,
            createdAt: dto.createdAt,
            updatedAt: dto.updatedAt
        )
    }

    static func statsToDomain(dto: RatingStatsDTO) -> RatingStats {
        // Convert String keys to Int keys
        let distribution = dto.ratingDistribution?
            .compactMapValues { $0 }
            .reduce(into: [Int: Int]()) { result, pair in
                if let key = Int(pair.key) {
                    result[key] = pair.value
                }
            } ?? [:]

        return RatingStats(
            averageRating: dto.averageRating,
            totalRatings: dto.totalRatings,
            ratingDistribution: distribution
        )
    }
}

Why enum (not struct/class)?
- Cannot be instantiated (all static methods)
- Namespace for related functions
- Swift pattern for utility types
```

#### I1.6: Update CourseMapper

**File to Modify:**
- `Data/Mapper/CourseMapper.swift`

**Mapping to Add:**

```
In toDomain(dto: CourseDTO):

averageRating: dto.averageRating ?? 0.0,
totalRatings: dto.totalRatings ?? 0

Nil-coalescing operator: Provides default if nil
```

**Phase I1 Deliverables:**
- [ ] 3 new DTO structs
- [ ] 2 new Domain model structs
- [ ] 1 updated CourseDTO
- [ ] 1 updated Course domain model
- [ ] 1 new RatingMapper
- [ ] 1 updated CourseMapper

**Dependencies:** None (foundation phase)

**Testing:** Unit tests for mappers

---

### Phase I2: Network & Repository Layer (2-3 hours)

**Objective:** Integrate with Backend API using URLSession.

#### I2.1: Update CourseAPIEndpoints

**File to Modify:**
- `Data/Repositories/CourseAPIEndpoints.swift`

**Endpoint Cases to Add:**

```
enum CourseAPIEndpoints: APIEndpoint {
    case getAllCourses
    case getCourseBySlug(String)

    // NEW: Rating endpoints
    case createRating(courseId: Int, request: RatingRequestDTO)
    case getCourseRatings(courseId: Int)
    case getRatingStats(courseId: Int)
    case getUserRating(courseId: Int, userId: Int)
    case updateRating(courseId: Int, userId: Int, request: RatingRequestDTO)
    case deleteRating(courseId: Int, userId: Int)

    var path: String {
        switch self {
        case .getAllCourses:
            return "/courses"
        case .getCourseBySlug(let slug):
            return "/courses/\(slug)"
        case .createRating(let courseId, _):
            return "/courses/\(courseId)/ratings"
        case .getCourseRatings(let courseId):
            return "/courses/\(courseId)/ratings"
        case .getRatingStats(let courseId):
            return "/courses/\(courseId)/ratings/stats"
        case .getUserRating(let courseId, let userId):
            return "/courses/\(courseId)/ratings/user/\(userId)"
        case .updateRating(let courseId, let userId, _):
            return "/courses/\(courseId)/ratings/\(userId)"
        case .deleteRating(let courseId, let userId):
            return "/courses/\(courseId)/ratings/\(userId)"
        }
    }

    var method: HTTPMethod {
        switch self {
        case .createRating:
            return .post
        case .updateRating:
            return .put
        case .deleteRating:
            return .delete
        case .getAllCourses, .getCourseBySlug,
             .getCourseRatings, .getRatingStats, .getUserRating:
            return .get
        }
    }

    var body: Data? {
        switch self {
        case .createRating(_, let request), .updateRating(_, _, let request):
            return try? JSONEncoder().encode(request)
        default:
            return nil
        }
    }
}
```

**Why Enum for Endpoints?**
- Type-safe API calls
- Associated values carry parameters
- Compiler ensures all cases handled
- Easy to add new endpoints

#### I2.2: Create Repository Protocol

**File to Create:**
- `Domain/Repositories/RatingRepositoryProtocol.swift`

**Protocol Definition:**

```
protocol RatingRepository {

    func createRating(
        courseId: Int,
        userId: Int,
        rating: Int
    ) async throws -> Rating

    func getCourseRatings(
        courseId: Int
    ) async throws -> [Rating]

    func getRatingStats(
        courseId: Int
    ) async throws -> RatingStats

    func getUserRating(
        courseId: Int,
        userId: Int
    ) async throws -> Rating?

    func updateRating(
        courseId: Int,
        userId: Int,
        rating: Int
    ) async throws -> Rating

    func deleteRating(
        courseId: Int,
        userId: Int
    ) async throws
}
```

**Why async throws?**
- `async`: Can await, doesn't block thread
- `throws`: Can throw errors (network, parsing, etc.)
- Swift's structured concurrency pattern
- Cleaner than completion handlers

**Why Optional Rating? in getUserRating?**
- 404 from API means "not found" (valid state)
- nil represents "user hasn't rated"
- Don't throw error for 404, return nil instead

#### I2.3: Implement Repository

**File to Create:**
- `Data/Repositories/RemoteRatingRepository.swift`

**Implementation Structure:**

```
class RemoteRatingRepository: RatingRepository {

    private let networkService: NetworkService

    init(networkService: NetworkService) {
        self.networkService = networkService
    }

    func createRating(
        courseId: Int,
        userId: Int,
        rating: Int
    ) async throws -> Rating {
        // 1. Create request DTO
        let request = RatingRequestDTO(userId: userId, rating: rating)

        // 2. Create endpoint
        let endpoint = CourseAPIEndpoints.createRating(
            courseId: courseId,
            request: request
        )

        // 3. Call network service
        let dto: RatingDTO = try await networkService.request(endpoint)

        // 4. Map to domain
        return RatingMapper.toDomain(dto: dto)
    }

    // Similar pattern for other methods...
}
```

**Error Handling Strategy:**

```
Network errors propagate as thrown errors:

1. URLSession errors (no internet, timeout)
2. HTTP errors (400, 500, etc.)
3. Decoding errors (invalid JSON)

All caught by caller and converted to user-facing messages
```

**Special Case: getUserRating**

```
func getUserRating(courseId: Int, userId: Int) async throws -> Rating? {
    let endpoint = CourseAPIEndpoints.getUserRating(
        courseId: courseId,
        userId: userId
    )

    do {
        let dto: RatingDTO = try await networkService.request(endpoint)
        return RatingMapper.toDomain(dto: dto)
    } catch NetworkError.httpError(404, _) {
        // 404 is not an error - user hasn't rated
        return nil
    } catch {
        // Other errors propagate
        throw error
    }
}

Why catch 404 specifically?
- 404 means "not found" - valid state
- User simply hasn't rated yet
- Don't treat as error, return nil
```

**Phase I2 Deliverables:**
- [ ] 6 new endpoint cases in CourseAPIEndpoints
- [ ] 1 new RatingRepository protocol
- [ ] 1 new RemoteRatingRepository implementation

**Dependencies:** Phase I1 (needs DTOs, Domain models, Mappers)

**Testing:**
- Unit tests with mocked NetworkService
- Test success cases, error cases, 404 handling

---

### Phase I3: ViewModel & State Management (2-3 hours)

**Objective:** Implement business logic with SwiftUI patterns.

#### I3.1: Define State Models

**File to Create:**
- `Presentation/ViewModels/RatingState.swift`

**State Enum:**

```
enum RatingState: Equatable {
    case idle
    case loading
    case success(Rating)
    case error(String)

    var isLoading: Bool {
        if case .loading = self {
            return true
        }
        return false
    }

    var errorMessage: String? {
        if case .error(let message) = self {
            return message
        }
        return nil
    }
}

Purpose: Represent rating operation state

Why Equatable?
- SwiftUI can optimize updates
- Can compare states: if state == .loading { ... }
- Required for some SwiftUI features
```

**Stats State Enum:**

```
enum RatingStatsState: Equatable {
    case loading
    case loaded(RatingStats)
    case error(String)
}
```

#### I3.2: Create RatingViewModel

**File to Create:**
- `Presentation/ViewModels/RatingViewModel.swift`

**ViewModel Structure:**

```
@MainActor
class RatingViewModel: ObservableObject {

    // Published properties (SwiftUI observes these)
    @Published var ratingState: RatingState = .idle
    @Published var statsState: RatingStatsState = .loading
    @Published var userRating: Rating? = nil

    private let repository: RatingRepository

    init(repository: RatingRepository) {
        self.repository = repository
    }

    // ... methods below
}

Why @MainActor?
- Ensures all property updates happen on main thread
- SwiftUI requires UI updates on main thread
- Prevents threading issues

Why @Published?
- Property wrapper for automatic observation
- SwiftUI views automatically re-render when these change
- Part of Combine framework
```

**ViewModel Methods:**

```
1. loadRatingStats(courseId: Int)

   func loadRatingStats(courseId: Int) async {
       statsState = .loading

       do {
           let stats = try await repository.getRatingStats(courseId: courseId)
           statsState = .loaded(stats)
       } catch {
           statsState = .error(error.localizedDescription)
       }
   }

   Why async (not async throws)?
   - ViewModel handles errors internally
   - Converts to state (.error)
   - View doesn't need to catch

2. loadUserRating(courseId: Int, userId: Int)

   func loadUserRating(courseId: Int, userId: Int) async {
       do {
           userRating = try await repository.getUserRating(
               courseId: courseId,
               userId: userId
           )
       } catch {
           userRating = nil
           // Silent failure - user hasn't rated
       }
   }

   Why silent failure?
   - Not having rated is not an error
   - Just set to nil

3. submitRating(courseId: Int, userId: Int, rating: Int)

   func submitRating(courseId: Int, userId: Int, rating: Int) async {
       ratingState = .loading

       do {
           // Decide: create or update?
           let result: Rating
           if userRating != nil {
               result = try await repository.updateRating(
                   courseId: courseId,
                   userId: userId,
                   rating: rating
               )
           } else {
               result = try await repository.createRating(
                   courseId: courseId,
                   userId: userId,
                   rating: rating
               )
           }

           ratingState = .success(result)
           userRating = result

           // Reload stats
           await loadRatingStats(courseId: courseId)
       } catch {
           ratingState = .error(error.localizedDescription)
       }
   }

4. deleteRating(courseId: Int, userId: Int)

   func deleteRating(courseId: Int, userId: Int) async {
       ratingState = .loading

       do {
           try await repository.deleteRating(
               courseId: courseId,
               userId: userId
           )

           userRating = nil
           ratingState = .idle

           await loadRatingStats(courseId: courseId)
       } catch {
           ratingState = .error(error.localizedDescription)
       }
   }

5. resetState()

   func resetState() {
       ratingState = .idle
   }
```

**Phase I3 Deliverables:**
- [ ] 1 new RatingState enum
- [ ] 1 new RatingStatsState enum
- [ ] 1 new RatingViewModel with 5 methods

**Dependencies:** Phase I2 (needs Repository)

**Testing:**
- Unit tests with mocked repository
- Test state transitions
- Test async/await behavior

---

### Phase I4: Display UI Components (1-2 hours)

**Objective:** Create read-only rating display views.

#### I4.1: Create StarRatingView

**File to Create:**
- `Presentation/Views/StarRatingView.swift`

**View Specification:**

```
struct StarRatingView: View {
    let rating: Double           // 0.0-5.0
    let totalRatings: Int
    let showCount: Bool
    let size: CGFloat

    init(
        rating: Double,
        totalRatings: Int = 0,
        showCount: Bool = false,
        size: CGFloat = 20
    ) {
        self.rating = rating
        self.totalRatings = totalRatings
        self.showCount = showCount
        self.size = size
    }

    var body: some View {
        HStack(spacing: 4) {
            ForEach(1...5, id: \.self) { index in
                Image(systemName: starIcon(for: index))
                    .foregroundColor(.yellow)
                    .font(.system(size: size))
            }

            if showCount && totalRatings > 0 {
                Text("(\(totalRatings))")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
    }

    private func starIcon(for position: Int) -> String {
        let threshold = Double(position)

        if rating >= threshold {
            return "star.fill"
        } else if rating >= threshold - 0.5 {
            return "star.leadinghalf.filled"
        } else {
            return "star"
        }
    }
}

Purpose: Display average rating with SF Symbols stars
```

**SF Symbols:**
- `star.fill`: Filled star
- `star.leadinghalf.filled`: Half-filled star
- `star`: Empty star outline

**Why SF Symbols?**
- Native iOS icons
- Automatic accessibility
- Respects dynamic type
- Consistent with system

**Accessibility:**

```
.accessibilityElement(children: .ignore)
.accessibilityLabel("\(rating, specifier: "%.1f") stars out of 5")
.accessibilityValue("\(totalRatings) ratings")
```

#### I4.2: Update CourseCardView

**File to Modify:**
- `Presentation/Views/CourseCardView.swift`

**Integration:**

```
VStack(alignment: .leading, spacing: 8) {
    Text(course.name)
        .font(.headline)

    Text(course.description)
        .font(.caption)
        .lineLimit(2)

    // NEW: Rating display
    if course.totalRatings > 0 {
        StarRatingView(
            rating: course.averageRating,
            totalRatings: course.totalRatings,
            showCount: true,
            size: 14
        )
    }
}
```

**Phase I4 Deliverables:**
- [ ] 1 new StarRatingView
- [ ] 1 updated CourseCardView

**Dependencies:** Phase I1 (Course model has rating fields)

**Testing:**
- SwiftUI preview tests
- Accessibility tests (VoiceOver)

---

### Phase I5: Interactive UI Components (2-3 hours)

**Objective:** Create interactive rating input views.

#### I5.1: Create RatingInputView

**File to Create:**
- `Presentation/Views/RatingInputView.swift`

**View Specification:**

```
struct RatingInputView: View {
    @Binding var rating: Int     // 0-5
    let isEnabled: Bool
    let size: CGFloat

    var body: some View {
        HStack(spacing: 4) {
            ForEach(1...5, id: \.self) { index in
                Button(action: {
                    if isEnabled {
                        rating = index
                    }
                }) {
                    Image(systemName: index <= rating ? "star.fill" : "star")
                        .foregroundColor(.yellow)
                        .font(.system(size: size))
                }
                .disabled(!isEnabled)
                .buttonStyle(PlainButtonStyle())
            }
        }
    }
}

Purpose: Interactive star selector for rating
```

**Why @Binding?**
- Two-way binding with parent view
- Parent controls the value
- Changes propagate back to parent
- SwiftUI's data flow pattern

**Haptic Feedback:**

```
import UIKit

Button(action: {
    if isEnabled {
        let impact = UIImpactFeedbackGenerator(style: .light)
        impact.impactOccurred()
        rating = index
    }
}) { ... }
```

**Accessibility:**

```
.accessibilityLabel("\(index) star\(index > 1 ? "s" : "")")
.accessibilityAddTraits(.isButton)
.accessibilityHint("Double tap to rate \(index) stars")
```

#### I5.2: Create RatingSheet

**File to Create:**
- `Presentation/Views/RatingSheet.swift`

**View Specification:**

```
struct RatingSheet: View {
    let courseName: String
    let currentRating: Int
    let onSubmit: (Int) -> Void
    let onDelete: (() -> Void)?
    let onDismiss: () -> Void
    let isLoading: Bool
    let error: String?

    @State private var selectedRating: Int

    init(
        courseName: String,
        currentRating: Int,
        onSubmit: @escaping (Int) -> Void,
        onDelete: (() -> Void)? = nil,
        onDismiss: @escaping () -> Void,
        isLoading: Bool = false,
        error: String? = nil
    ) {
        self.courseName = courseName
        self.currentRating = currentRating
        self.onSubmit = onSubmit
        self.onDelete = onDelete
        self.onDismiss = onDismiss
        self.isLoading = isLoading
        self.error = error
        _selectedRating = State(initialValue: currentRating)
    }

    var body: some View {
        NavigationView {
            VStack(spacing: 24) {

                // Course name
                Text(courseName)
                    .font(.title3)
                    .foregroundColor(.secondary)

                // Rating input
                RatingInputView(
                    rating: $selectedRating,
                    isEnabled: !isLoading,
                    size: 48
                )

                // Selected rating text
                if selectedRating > 0 {
                    Text("\(selectedRating) star\(selectedRating > 1 ? "s" : "")")
                        .font(.title2)
                }

                // Error message
                if let error = error {
                    Text(error)
                        .foregroundColor(.red)
                        .font(.caption)
                        .padding()
                        .background(Color.red.opacity(0.1))
                        .cornerRadius(8)
                }

                Spacer()

                // Actions
                HStack(spacing: 12) {

                    // Delete button (if editing)
                    if let onDelete = onDelete {
                        Button(action: onDelete) {
                            Text("Delete")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered)
                        .tint(.red)
                        .disabled(isLoading)
                    }

                    // Submit button
                    Button(action: { onSubmit(selectedRating) }) {
                        if isLoading {
                            ProgressView()
                                .frame(maxWidth: .infinity)
                        } else {
                            Text(currentRating > 0 ? "Update" : "Submit")
                                .frame(maxWidth: .infinity)
                        }
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(isLoading || selectedRating == 0)
                }
                .padding(.horizontal)
            }
            .padding()
            .navigationTitle("Rate Course")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Cancel") {
                        onDismiss()
                    }
                }
            }
        }
    }
}

Purpose: Modal sheet for rating submission
```

**Sheet Presentation:**

```
In parent view:

@State private var showRatingSheet = false

Button("Rate This Course") {
    showRatingSheet = true
}
.sheet(isPresented: $showRatingSheet) {
    RatingSheet(
        courseName: course.name,
        currentRating: viewModel.userRating?.rating ?? 0,
        onSubmit: { rating in
            Task {
                await viewModel.submitRating(
                    courseId: course.id,
                    userId: userId,
                    rating: rating
                )
            }
        },
        onDelete: viewModel.userRating != nil ? {
            Task {
                await viewModel.deleteRating(
                    courseId: course.id,
                    userId: userId
                )
            }
        } : nil,
        onDismiss: { showRatingSheet = false },
        isLoading: viewModel.ratingState.isLoading,
        error: viewModel.ratingState.errorMessage
    )
}
```

**Auto-dismiss on Success:**

```
.onChange(of: viewModel.ratingState) { state in
    if case .success = state {
        showRatingSheet = false
        viewModel.resetState()
    }
}
```

**Phase I5 Deliverables:**
- [ ] 1 new RatingInputView
- [ ] 1 new RatingSheet

**Dependencies:** Phase I3 (needs RatingViewModel)

**Testing:**
- SwiftUI preview tests
- Interaction tests
- Accessibility tests

---

### Phase I6: Screens & Integration (3-4 hours)

**Objective:** Create full screens and integrate components.

#### I6.1: Create CourseDetailView

**File to Create:**
- `Presentation/Views/CourseDetailView.swift`

**View Structure:**

```
struct CourseDetailView: View {
    let courseId: Int
    let userId: Int

    @StateObject private var viewModel: RatingViewModel
    @State private var showRatingSheet = false

    init(courseId: Int, userId: Int, repository: RatingRepository) {
        self.courseId = courseId
        self.userId = userId
        _viewModel = StateObject(wrappedValue: RatingViewModel(repository: repository))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {

                // Course header
                // ... existing course info

                // Rating section
                VStack(alignment: .leading, spacing: 12) {
                    Text("Course Rating")
                        .font(.headline)

                    switch viewModel.statsState {
                    case .loading:
                        ProgressView()

                    case .loaded(let stats):
                        StarRatingView(
                            rating: stats.averageRating,
                            totalRatings: stats.totalRatings,
                            showCount: true,
                            size: 24
                        )

                        Button(action: { showRatingSheet = true }) {
                            Text(viewModel.userRating != nil ?
                                "Update Your Rating" : "Rate This Course")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent)

                    case .error(let message):
                        Text(message)
                            .foregroundColor(.red)
                    }
                }
                .padding()
                .background(Color(.systemGray6))
                .cornerRadius(12)

                // Course content
                // ... lessons, classes, etc.
            }
            .padding()
        }
        .navigationTitle("Course Details")
        .task {
            await viewModel.loadRatingStats(courseId: courseId)
            await viewModel.loadUserRating(courseId: courseId, userId: userId)
        }
        .sheet(isPresented: $showRatingSheet) {
            RatingSheet(
                courseName: "Course Name",
                currentRating: viewModel.userRating?.rating ?? 0,
                onSubmit: { rating in
                    Task {
                        await viewModel.submitRating(
                            courseId: courseId,
                            userId: userId,
                            rating: rating
                        )
                    }
                },
                onDelete: viewModel.userRating != nil ? {
                    Task {
                        await viewModel.deleteRating(
                            courseId: courseId,
                            userId: userId
                        )
                    }
                } : nil,
                onDismiss: { showRatingSheet = false },
                isLoading: viewModel.ratingState.isLoading,
                error: viewModel.ratingState.errorMessage
            )
        }
        .onChange(of: viewModel.ratingState) { state in
            if case .success = state {
                showRatingSheet = false
                viewModel.resetState()
            }
        }
    }
}

Purpose: Full course detail screen with rating functionality
```

**Why .task modifier?**
- SwiftUI lifecycle-aware
- Automatically called when view appears
- Supports async/await
- Automatically cancelled when view disappears

#### I6.2: Add Navigation

**File to Modify:**
- Navigation coordinator or main app structure

**Navigation Pattern:**

```
NavigationLink(destination: CourseDetailView(
    courseId: course.id,
    userId: /* from auth context */,
    repository: RemoteRatingRepository(networkService: networkService)
)) {
    CourseCardView(course: course)
}
```

#### I6.3: Optional: Rating Distribution View

**File to Create (Optional):**
- `Presentation/Views/RatingDistributionView.swift`

**Purpose:** Bar chart showing rating distribution

**Layout:**

```
VStack(alignment: .leading, spacing: 8) {
    Text("Rating Distribution")
        .font(.headline)

    ForEach([5, 4, 3, 2, 1], id: \.self) { stars in
        HStack {
            Text("\(stars) ★")
                .frame(width: 40)

            GeometryReader { geometry in
                HStack(spacing: 0) {
                    Rectangle()
                        .fill(Color.yellow)
                        .frame(width: barWidth(
                            for: stars,
                            in: geometry.size.width
                        ))

                    Spacer()
                }
            }
            .frame(height: 20)

            Text("\(count(for: stars))")
                .frame(width: 30, alignment: .trailing)
        }
    }
}
```

**Phase I6 Deliverables:**
- [ ] 1 new CourseDetailView
- [ ] Navigation integration
- [ ] (Optional) RatingDistributionView

**Dependencies:** Phase I5 (needs all UI components)

**Testing:**
- SwiftUI preview tests
- UI flow tests
- VoiceOver tests

---

### Phase I7: Testing (2-3 hours)

**Objective:** Ensure all components work correctly.

#### I7.1: Unit Tests

**Files to Create:**
- `Tests/RatingMapperTests.swift`
- `Tests/RemoteRatingRepositoryTests.swift`
- `Tests/RatingViewModelTests.swift`

**RatingMapper Tests:**

```
class RatingMapperTests: XCTestCase {

    func testDTOToDomainMapsAllFields() {
        let dto = RatingDTO(
            id: 1,
            courseId: 10,
            userId: 42,
            rating: 5,
            createdAt: "2025-01-06T10:30:00Z",
            updatedAt: "2025-01-06T10:30:00Z"
        )

        let domain = RatingMapper.toDomain(dto: dto)

        XCTAssertEqual(domain.id, 1)
        XCTAssertEqual(domain.courseId, 10)
        XCTAssertEqual(domain.userId, 42)
        XCTAssertEqual(domain.rating, 5)
    }

    func testStatsMapperConvertsStringKeysToInts() {
        let dto = RatingStatsDTO(
            averageRating: 4.5,
            totalRatings: 10,
            ratingDistribution: ["1": 2, "5": 8]
        )

        let domain = RatingMapper.statsToDomain(dto: dto)

        XCTAssertEqual(domain.ratingDistribution[1], 2)
        XCTAssertEqual(domain.ratingDistribution[5], 8)
    }
}
```

**Repository Tests:**

```
class RemoteRatingRepositoryTests: XCTestCase {

    var repository: RemoteRatingRepository!
    var mockNetworkService: MockNetworkService!

    override func setUp() {
        super.setUp()
        mockNetworkService = MockNetworkService()
        repository = RemoteRatingRepository(
            networkService: mockNetworkService
        )
    }

    func testCreateRatingSuccess() async throws {
        // Arrange
        mockNetworkService.mockResponse = mockRatingDTO

        // Act
        let rating = try await repository.createRating(
            courseId: 1,
            userId: 42,
            rating: 5
        )

        // Assert
        XCTAssertEqual(rating.rating, 5)
        XCTAssertEqual(mockNetworkService.lastEndpoint, .createRating)
    }

    func testGetUserRating404ReturnsNil() async throws {
        // Arrange
        mockNetworkService.mockError = NetworkError.httpError(404, "Not Found")

        // Act
        let rating = try await repository.getUserRating(
            courseId: 1,
            userId: 42
        )

        // Assert
        XCTAssertNil(rating)
    }
}
```

**ViewModel Tests:**

```
@MainActor
class RatingViewModelTests: XCTestCase {

    var viewModel: RatingViewModel!
    var mockRepository: MockRatingRepository!

    override func setUp() {
        super.setUp()
        mockRepository = MockRatingRepository()
        viewModel = RatingViewModel(repository: mockRepository)
    }

    func testSubmitRatingUpdatesState() async {
        // Arrange
        mockRepository.mockRating = Rating(
            id: 1,
            courseId: 1,
            userId: 42,
            rating: 5,
            createdAt: "",
            updatedAt: ""
        )

        // Act
        await viewModel.submitRating(courseId: 1, userId: 42, rating: 5)

        // Assert
        if case .success(let rating) = viewModel.ratingState {
            XCTAssertEqual(rating.rating, 5)
        } else {
            XCTFail("Expected success state")
        }
    }
}
```

#### I7.2: SwiftUI Preview Tests

**Preview Providers:**

```
struct StarRatingView_Previews: PreviewProvider {
    static var previews: some View {
        VStack(spacing: 20) {
            StarRatingView(rating: 0.0, showCount: true, size: 20)
            StarRatingView(rating: 2.5, showCount: true, size: 20)
            StarRatingView(rating: 5.0, showCount: true, size: 20)
        }
        .padding()
    }
}
```

#### I7.3: Integration Tests

**Test Scenario: Complete Rating Flow**

```
func testCompleteRatingFlow() async throws {
    // Given
    let view = CourseDetailView(courseId: 1, userId: 42, repository: repository)

    // When
    view.showRatingSheet = true
    view.selectedRating = 5
    await view.submitRating()

    // Then
    XCTAssertEqual(view.viewModel.userRating?.rating, 5)
    XCTAssertFalse(view.showRatingSheet)
}
```

**Phase I7 Deliverables:**
- [ ] Unit tests for Mapper, Repository, ViewModel
- [ ] SwiftUI preview tests
- [ ] Integration tests

**Dependencies:** All previous phases

**Test Coverage Goal:** 80%+ for business logic

---

## 4. TECHNICAL DECISIONS & RATIONALE

### 4.1 Why Clean Architecture?

**Problem:** Tight coupling between UI, business logic, and data access.

**Solution:** Separate into three layers:
1. **Presentation**: UI and state management
2. **Domain**: Business entities and rules
3. **Data**: API integration and data transformation

**Benefits:**
- **Testability**: Each layer can be tested in isolation
- **Maintainability**: Changes in one layer don't affect others
- **Scalability**: Easy to add new features
- **Platform Independence**: Domain layer has no platform code

**Trade-offs:**
- More files and boilerplate
- Learning curve for new developers
- Overkill for very simple apps

**Verdict:** Worth it for medium-to-large apps like Platziflix.

### 4.2 Why Sealed Classes (Android) vs Enums (iOS)?

**Android: Sealed Classes**

```
sealed class RatingUiState {
    object Idle : RatingUiState()
    data class Success(val rating: Rating) : RatingUiState()
}
```

**Benefits:**
- Each subclass can carry different data types
- Exhaustive when expressions (compiler-checked)
- Can have multiple instances of same subclass
- Can inherit from sealed class

**iOS: Enums with Associated Values**

```
enum RatingState {
    case idle
    case success(Rating)
}
```

**Benefits:**
- More concise syntax
- Pattern matching with switch
- Can't accidentally create invalid states
- Native Swift pattern

**Similarity:** Both provide type-safe state modeling with compiler checks.

### 4.3 Why Repository Pattern?

**Problem:** ViewModels directly calling API services creates tight coupling.

**Solution:** Abstract data access behind repository interface.

**Benefits:**
1. **Testability**: Mock repositories in tests
2. **Flexibility**: Swap remote/local sources
3. **Consistency**: Single place for data operations
4. **Separation**: ViewModels don't know about API details

**Example:**

```
Without Repository:
ViewModel → ApiService (tight coupling)

With Repository:
ViewModel → Repository Interface ← Repository Impl → ApiService
(loose coupling via interface)
```

### 4.4 Why Mapper Pattern?

**Problem:** API DTOs leak into business logic.

**Solution:** Transform DTOs to clean domain models at the boundary.

**Benefits:**
1. **Decoupling**: Domain models independent of API structure
2. **Naming**: Convert snake_case to camelCase
3. **Validation**: Ensure data integrity
4. **Defaults**: Apply sensible defaults for nulls
5. **Evolution**: API can change without affecting domain

**Example Transformation:**

```
API DTO (snake_case, nullables):
{
  "course_id": 1,
  "user_id": 42,
  "rating": 5,
  "created_at": "..."
}

Domain Model (camelCase, non-null):
Rating(
  courseId: 1,
  userId: 42,
  rating: 5,  // Guaranteed 1-5
  createdAt: "..."
)
```

### 4.5 Why StateFlow (Android) vs @Published (iOS)?

**Android: StateFlow**

```
private val _state = MutableStateFlow(Initial)
val state: StateFlow = _state.asStateFlow()
```

**Benefits:**
- Coroutines integration
- Lifecycle-aware (viewModelScope)
- Backpressure handling
- Replay last value for new subscribers

**iOS: @Published**

```
@Published var state: State = .initial
```

**Benefits:**
- Property wrapper (less boilerplate)
- Automatic Combine integration
- SwiftUI automatic observation
- Native Swift pattern

**Similarity:** Both provide reactive state with automatic observation.

### 4.6 Why Dependency Injection?

**Problem:** Hard to test classes that create their own dependencies.

**Solution:** Inject dependencies via constructor.

**Without DI:**

```
class ViewModel {
    private val repository = RemoteRepository(ApiService())
    // Hard to test - can't mock repository
}
```

**With DI:**

```
class ViewModel(private val repository: Repository) {
    // Easy to test - inject mock repository
}
```

**Benefits:**
1. **Testability**: Inject mocks in tests
2. **Flexibility**: Swap implementations
3. **Lifecycle**: DI framework manages lifecycles
4. **Decoupling**: Class doesn't know about concrete implementations

---

## 5. USER FLOW DOCUMENTATION

### 5.1 View Ratings Flow

**Steps:**

```
1. User opens CourseDetailScreen/View
2. Screen appears
3. ViewModel.loadRatingStats() called automatically
4. State changes: Loading → Loaded
5. UI displays star rating and count
6. User sees: "★★★★☆ (42 ratings)"
```

**State Transitions:**

```
Initial State:
  statsState = .loading
  UI shows: ProgressView/Spinner

Loading Complete:
  statsState = .loaded(RatingStats(average: 4.5, total: 42))
  UI shows: StarRatingDisplay with 4.5 stars

Error Case:
  statsState = .error("Network error")
  UI shows: Error message
```

### 5.2 Submit New Rating Flow

**Steps:**

```
1. User taps "Rate This Course" button
2. Bottom sheet/modal appears
3. User taps stars to select rating (e.g., 5 stars)
4. Stars visually update to show selection
5. User taps "Submit" button
6. ViewModel.submitRating() called
7. State changes: Idle → Loading
8. UI shows loading indicator on button
9. API call succeeds
10. State changes: Loading → Success
11. Modal automatically dismisses
12. Rating stats reload automatically
13. Button text changes to "Update Your Rating"
```

**State Transitions:**

```
Initial:
  ratingState = .idle
  userRating = nil
  Button text: "Rate This Course"

User Opens Sheet:
  Sheet presented
  selectedRating = 0 (no selection)

User Selects 5 Stars:
  selectedRating = 5
  Submit button enabled

User Submits:
  ratingState = .loading
  Submit button shows spinner

API Success:
  ratingState = .success(Rating)
  userRating = Rating(rating: 5)
  Sheet dismisses
  Stats reload
  Button text: "Update Your Rating"

API Error:
  ratingState = .error("Failed to submit")
  Error message shown in sheet
  Sheet remains open
```

### 5.3 Update Existing Rating Flow

**Steps:**

```
1. User taps "Update Your Rating" button
2. Bottom sheet appears pre-filled with current rating
3. Stars show current rating (e.g., 4 stars selected)
4. User taps different star (e.g., 5 stars)
5. Selection updates visually
6. User taps "Update" button
7. ViewModel.submitRating() determines it's an update
8. API PUT call instead of POST
9. State changes: Loading → Success
10. Modal dismisses
11. Stats reload with new average
```

**Difference from Submit New:**
- Stars pre-filled with current rating
- Button text: "Update" instead of "Submit"
- "Delete" button visible
- ViewModel calls updateRating() instead of createRating()

### 5.4 Delete Rating Flow

**Steps:**

```
1. User taps "Update Your Rating" button
2. Bottom sheet appears
3. User taps "Delete" button (red, outlined)
4. Confirmation dialog appears: "Delete your rating?"
5. User taps "Delete" to confirm
6. ViewModel.deleteRating() called
7. State changes: Idle → Loading
8. API DELETE call succeeds
9. userRating set to nil
10. Modal dismisses
11. Stats reload
12. Button text changes to "Rate This Course"
```

**State Transitions:**

```
Before Delete:
  userRating = Rating(rating: 4)
  Button text: "Update Your Rating"

User Confirms Delete:
  ratingState = .loading

Delete Success:
  ratingState = .idle
  userRating = nil
  Sheet dismisses
  Stats reload
  Button text: "Rate This Course"
```

### 5.5 Error Handling Flow

**Network Error:**

```
1. User submits rating
2. Network request fails (no internet)
3. State: .error("Network connection lost")
4. Error message displayed in sheet
5. Sheet remains open
6. User can retry or dismiss
```

**Validation Error:**

```
1. User taps Submit without selecting stars
2. Submit button disabled (prevents this)
3. If validation at API level fails:
   - Error: "Rating must be between 1-5"
   - Displayed in sheet
```

**404 Error (getUserRating):**

```
1. ViewModel loads user's rating
2. API returns 404 (not found)
3. userRating = nil (not an error)
4. Button shows: "Rate This Course"
```

---

## 6. CROSS-PLATFORM CONSIDERATIONS

### 6.1 Design System Alignment

**Color Consistency:**

```
Filled Star:    #FFD700 (Gold) - RGB(255, 215, 0)
Empty Star:     #E0E0E0 (Gray) - RGB(224, 224, 224)

Android (Compose):
Color(0xFFFFD700)  // ARGB format
Color(0xFFE0E0E0)

iOS (SwiftUI):
Color(red: 255/255, green: 215/255, blue: 0/255)
Color(red: 224/255, green: 224/255, blue: 224/255)
```

**Size Consistency:**

```
Small:   16dp/pt
Medium:  20dp/pt
Large:   24dp/pt

Android:
size = 16.dp

iOS:
size: CGFloat = 16
```

**Spacing Consistency:**

```
Between stars:      4dp/pt
Card padding:       16dp/pt
Section spacing:    12dp/pt

Consistent across platforms
```

### 6.2 API Error Handling Patterns

**Consistent Error Messages:**

```
Network Error:
  Android: "Network connection lost. Please check your internet."
  iOS:     "Network connection lost. Please check your internet."
  (Exact same text)

Validation Error:
  Android: "Rating must be between 1 and 5 stars"
  iOS:     "Rating must be between 1 and 5 stars"
  (Exact same text)

Server Error:
  Android: "Something went wrong. Please try again later."
  iOS:     "Something went wrong. Please try again later."
  (Exact same text)
```

**Error Code Mapping:**

```
HTTP 400 → "Invalid request"
HTTP 404 → Return null (not error) for getUserRating
HTTP 500 → "Server error. Please try again."
Timeout  → "Request timed out"
No Internet → "No internet connection"
```

### 6.3 Offline Behavior

**Current Implementation (Phase 1):**
- No offline support
- All operations require network
- Errors displayed when offline

**Future Enhancement:**
- Cache rating stats locally
- Queue rating submissions
- Sync when back online

**Recommended Approach:**

```
1. Display cached stats immediately
2. Fetch fresh data in background
3. Update UI when fresh data arrives
4. If offline, show cached data with indicator
```

### 6.4 Cache Strategies

**Per Platform:**

```
Android:
- Use Room database for local cache
- Cache strategy per resource:
  - Rating stats: 5 minutes
  - User's rating: Until mutation
  - Course list: 1 minute

iOS:
- Use UserDefaults or Core Data
- Same cache durations as Android
```

**Cache Invalidation:**

```
Invalidate on:
1. User submits new rating
2. User updates rating
3. User deletes rating
4. Explicit refresh action
5. Cache expires (time-based)
```

---

## 7. TESTING STRATEGY

### 7.1 Unit Test Coverage

**Target:** 80%+ coverage for business logic

**What to Test:**

```
1. Mappers (100% coverage)
   - DTO to Domain transformations
   - Null handling
   - Type conversions (String → Int for distribution)

2. Repository (90% coverage)
   - Success cases
   - Error cases (network, parsing, HTTP errors)
   - 404 handling for getUserRating
   - Result wrapping

3. ViewModel (85% coverage)
   - State transitions
   - Event handling
   - Error propagation
   - Coroutine/async behavior
```

**What NOT to Test:**
- UI layouts (use preview/snapshot tests)
- Third-party libraries (Retrofit, URLSession)
- Simple getters/setters

### 7.2 Integration Test Strategy

**Test Pyramid:**

```
         /\
        /  \     E2E Tests (10%)
       /    \    - Full user flows
      /------\   - Slow, brittle
     /        \
    /          \ Integration Tests (20%)
   /            \ - Multiple components
  /--------------\ - API + Repository + ViewModel
 /                \
/------------------\ Unit Tests (70%)
                     - Individual components
                     - Fast, reliable
```

**Integration Test Scenarios:**

```
1. API → Repository → ViewModel
   - Mock API service
   - Real repository
   - Real ViewModel
   - Assert state changes

2. Complete Rating Flow
   - User opens detail screen
   - Loads stats
   - Submits rating
   - Stats update
   - All steps verified
```

### 7.3 UI Test Specifications

**Android (Compose UI Tests):**

```
Test Cases:
1. StarRatingDisplay renders correctly
2. RatingInput responds to taps
3. RatingBottomSheet opens/closes
4. Submit button disabled when no rating selected
5. Loading indicator shows during API call
6. Error message displays on failure
```

**iOS (XCUITest):**

```
Test Cases:
1. StarRatingView displays correct stars
2. RatingInputView registers taps
3. RatingSheet presents/dismisses
4. Submit button state changes correctly
5. Loading spinner appears during submission
6. Error alert shows on failure
```

**Accessibility Tests:**

```
Android (TalkBack):
1. Star rating announces: "4.5 stars out of 5"
2. Rating input announces: "Tap to rate 5 stars"
3. Submit button announces state (enabled/disabled)

iOS (VoiceOver):
1. Star rating label: "4.5 stars out of 5, 42 ratings"
2. Rating button hint: "Double tap to rate 5 stars"
3. Sheet navigation works with VoiceOver
```

### 7.4 Test Coverage Goals

**Per Layer:**

```
Data Layer:     90%+
  - DTOs: 100% (simple structures)
  - Mappers: 100% (pure functions)
  - Repository: 85% (network mocking)

Domain Layer:   95%+
  - Models: 100% (data classes)
  - Interfaces: N/A (no logic)

Presentation:   75%+
  - ViewModels: 85% (state logic)
  - UI Components: 60% (snapshot/preview tests)
```

---

## 8. IMPLEMENTATION TIMELINE

### 8.1 Detailed Timeline

**Android Implementation:**

```
Week 1:
  Day 1-2: Phase A1 + A2 (Foundation + Network) - 4-5 hours
  Day 3:   Phase A3 (ViewModel) - 2-3 hours
  Day 4:   Phase A4 + A5 (UI Components) - 3-4 hours
  Day 5:   Phase A6 (Screens) - 3-4 hours

Week 2:
  Day 1-2: Phase A7 (Testing) - 2-3 hours
  Day 3:   Bug fixes, polish - 2 hours

Total: 18-22 hours
```

**iOS Implementation:**

```
Week 1:
  Day 1-2: Phase I1 + I2 (Foundation + Network) - 4-5 hours
  Day 3:   Phase I3 (ViewModel) - 2-3 hours
  Day 4:   Phase I4 + I5 (UI Components) - 3-4 hours
  Day 5:   Phase I6 (Screens) - 3-4 hours

Week 2:
  Day 1-2: Phase I7 (Testing) - 2-3 hours
  Day 3:   Bug fixes, polish - 2 hours

Total: 18-22 hours
```

### 8.2 Parallel Work Opportunities

**If 2 Developers:**

```
Developer 1: Android
  - Phases A1-A7 sequentially
  - 18-22 hours over 2 weeks

Developer 2: iOS
  - Phases I1-I7 sequentially
  - 18-22 hours over 2 weeks

Both work in parallel
Timeline: 2 weeks total
```

**If 1 Developer:**

```
Sequential implementation:
  Week 1-2: Android phases
  Week 3-4: iOS phases

Timeline: 4 weeks total
```

### 8.3 Critical Path

**Dependencies:**

```
Backend API (prerequisite) →

Android:
  A1 (DTOs/Models) → A2 (Network/Repo) → A3 (ViewModel) → A4/A5 (UI) → A6 (Screens) → A7 (Tests)

iOS:
  I1 (DTOs/Models) → I2 (Network/Repo) → I3 (ViewModel) → I4/I5 (UI) → I6 (Screens) → I7 (Tests)

Critical path: Backend → Data Layer → Domain → Presentation
```

### 8.4 Risk Buffer

**Add 20% buffer for:**
- Bug fixes discovered during testing
- API integration issues
- Platform-specific quirks
- Design revisions
- Code review feedback

**Adjusted Totals:**
- Android: 22-26 hours
- iOS: 22-26 hours
- Combined: 44-52 hours

---

## 9. RISK MITIGATION

### 9.1 Technical Risks

**Risk 1: API Integration Issues**
- **Probability:** Medium
- **Impact:** High
- **Mitigation:**
  - Test API endpoints independently first
  - Mock API responses during development
  - Graceful error handling for all edge cases
  - Fallback to cached data when possible

**Risk 2: State Management Complexity**
- **Probability:** Medium
- **Impact:** Medium
- **Mitigation:**
  - Use proven patterns (sealed classes, @Published)
  - Keep state simple and flat
  - Test state transitions thoroughly
  - Document state machine behavior

**Risk 3: Cross-Platform Consistency**
- **Probability:** Low
- **Impact:** Medium
- **Mitigation:**
  - Define design system tokens upfront
  - Use exact color codes and sizes
  - Review both platforms side-by-side
  - Shared error message constants

**Risk 4: Performance with Many Ratings**
- **Probability:** Low
- **Impact:** Low
- **Mitigation:**
  - Pagination for rating lists (future)
  - Lazy loading of rating distribution
  - Cache rating stats aggressively

### 9.2 Implementation Risks

**Risk 1: Underestimated Complexity**
- **Mitigation:** 20% time buffer included

**Risk 2: Scope Creep**
- **Mitigation:** Strict phase boundaries, defer non-essential features

**Risk 3: Testing Gaps**
- **Mitigation:** Write tests alongside implementation, not after

### 9.3 User Experience Risks

**Risk 1: Confusing Rating UX**
- **Mitigation:**
  - Clear visual feedback on tap
  - Confirmation before delete
  - Success messages after submit
  - Error messages are actionable

**Risk 2: Slow API Responses**
- **Mitigation:**
  - Loading states prevent confusion
  - Optimistic updates where safe
  - Timeout handling with retry

---

## 10. IMPLEMENTATION CHECKLISTS

### Android Complete Checklist

**Phase A1: Foundation**
- [ ] Create RatingDTO.kt with GSON annotations
- [ ] Create RatingStatsDTO.kt
- [ ] Create RatingRequestDTO.kt
- [ ] Update CourseDTO with rating fields
- [ ] Create Rating domain model
- [ ] Create RatingStats domain model
- [ ] Update Course domain model
- [ ] Create RatingMapper with 3 functions
- [ ] Update CourseMapper
- [ ] Write mapper unit tests

**Phase A2: Network**
- [ ] Add 6 endpoints to ApiService
- [ ] Create RatingRepository interface
- [ ] Create RemoteRatingRepository
- [ ] Implement createRating with error handling
- [ ] Implement getRatingStats
- [ ] Implement getUserRating (404 handling)
- [ ] Implement updateRating
- [ ] Implement deleteRating
- [ ] Update AppModule with repository provider
- [ ] Write repository unit tests

**Phase A3: ViewModel**
- [ ] Create RatingUiState sealed class
- [ ] Create RatingStatsUiState sealed class
- [ ] Create RatingUiEvent sealed class
- [ ] Create RatingViewModel
- [ ] Implement loadRatingStats()
- [ ] Implement loadUserRating()
- [ ] Implement submitRating()
- [ ] Implement deleteRating()
- [ ] Implement resetState()
- [ ] Write ViewModel unit tests

**Phase A4: Display UI**
- [ ] Create StarRatingDisplay composable
- [ ] Add star rendering logic
- [ ] Add accessibility labels
- [ ] Update CourseCard with rating display
- [ ] Write Compose UI tests

**Phase A5: Interactive UI**
- [ ] Create RatingInput composable
- [ ] Add tap handling
- [ ] Add haptic feedback
- [ ] Create RatingBottomSheet
- [ ] Add loading states
- [ ] Add error display
- [ ] Add delete button (conditional)
- [ ] Write interaction tests

**Phase A6: Screens**
- [ ] Create CourseDetailScreen
- [ ] Add rating section layout
- [ ] Integrate StarRatingDisplay
- [ ] Add "Rate This Course" button
- [ ] Add bottom sheet integration
- [ ] Add auto-dismiss on success
- [ ] Wire up navigation
- [ ] (Optional) Create RatingDistributionChart
- [ ] Write screen UI tests

**Phase A7: Testing**
- [ ] Write mapper tests (100% coverage)
- [ ] Write repository tests (85% coverage)
- [ ] Write ViewModel tests (85% coverage)
- [ ] Write Compose UI tests
- [ ] Write integration tests
- [ ] Run TalkBack accessibility audit
- [ ] Fix bugs found in testing
- [ ] Code review and polish

### iOS Complete Checklist

**Phase I1: Foundation**
- [ ] Create RatingDTO.swift with Codable
- [ ] Create RatingStatsDTO.swift
- [ ] Create RatingRequestDTO.swift
- [ ] Update CourseDTO with rating properties
- [ ] Create Rating domain model (Identifiable, Equatable)
- [ ] Create RatingStats domain model
- [ ] Update Course domain model
- [ ] Create RatingMapper enum
- [ ] Update CourseMapper
- [ ] Write mapper unit tests

**Phase I2: Network**
- [ ] Add 6 endpoint cases to CourseAPIEndpoints
- [ ] Implement path for each case
- [ ] Implement method for each case
- [ ] Implement body for POST/PUT
- [ ] Create RatingRepository protocol
- [ ] Create RemoteRatingRepository class
- [ ] Implement createRating with async throws
- [ ] Implement getRatingStats
- [ ] Implement getUserRating (404 handling)
- [ ] Implement updateRating
- [ ] Implement deleteRating
- [ ] Write repository unit tests

**Phase I3: ViewModel**
- [ ] Create RatingState enum
- [ ] Create RatingStatsState enum
- [ ] Create RatingViewModel (@MainActor, ObservableObject)
- [ ] Add @Published properties
- [ ] Implement loadRatingStats() async
- [ ] Implement loadUserRating() async
- [ ] Implement submitRating() async
- [ ] Implement deleteRating() async
- [ ] Implement resetState()
- [ ] Write ViewModel unit tests

**Phase I4: Display UI**
- [ ] Create StarRatingView struct
- [ ] Add star rendering with SF Symbols
- [ ] Add accessibility labels
- [ ] Update CourseCardView with rating
- [ ] Create preview providers
- [ ] Test with VoiceOver

**Phase I5: Interactive UI**
- [ ] Create RatingInputView with @Binding
- [ ] Add button actions
- [ ] Add haptic feedback
- [ ] Add accessibility traits
- [ ] Create RatingSheet view
- [ ] Add loading states
- [ ] Add error display
- [ ] Add delete button (conditional)
- [ ] Write interaction tests

**Phase I6: Screens**
- [ ] Create CourseDetailView struct
- [ ] Add @StateObject for ViewModel
- [ ] Add rating section layout
- [ ] Add StarRatingView integration
- [ ] Add "Rate This Course" button
- [ ] Add .sheet modifier
- [ ] Add .task modifier for data loading
- [ ] Add .onChange for auto-dismiss
- [ ] Wire up navigation
- [ ] (Optional) Create RatingDistributionView
- [ ] Write UI tests

**Phase I7: Testing**
- [ ] Write mapper tests (100% coverage)
- [ ] Write repository tests (85% coverage)
- [ ] Write ViewModel tests (@MainActor)
- [ ] Write SwiftUI preview tests
- [ ] Write integration tests
- [ ] Run VoiceOver accessibility audit
- [ ] Fix bugs found in testing
- [ ] Code review and polish

---

## 11. SUMMARY

This comprehensive implementation plan provides a detailed, phase-by-phase guide for building the rating system on both Android and iOS platforms. Key takeaways:

**Architecture:**
- Clean Architecture with three layers (Data, Domain, Presentation)
- MVVM pattern for state management
- Repository pattern for data abstraction
- Mapper pattern for DTO transformation

**Implementation Approach:**
- Layer-by-layer: Start with Data, then Domain, then Presentation
- Test alongside implementation
- Parallel development for Android and iOS
- Consistent design across platforms

**Timeline:**
- Android: 18-22 hours (7 phases)
- iOS: 18-22 hours (7 phases)
- Total: 36-44 hours (can be parallelized)

**Quality:**
- 80%+ test coverage for business logic
- Accessibility support (TalkBack, VoiceOver)
- Consistent error handling
- Design system compliance

**Next Steps:**
1. Review this plan with team
2. Assign developers to platforms
3. Set up testing infrastructure
4. Begin Phase 1 (Foundation) for each platform
5. Conduct phase reviews before proceeding

This plan serves as a blueprint for implementation - developers should refer to this document throughout the development process to ensure consistency and completeness.
