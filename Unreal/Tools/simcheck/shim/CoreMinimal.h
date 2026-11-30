#include <map>
// Minimal stand-ins for the few Unreal types HRSim uses, so the real HRSim.cpp compiles with plain g++/clang.
// NOT Unreal Engine. Only for checking gameplay logic outside the engine (see ../README.md).
#pragma once
#include <vector>
#include <string>
#include <cmath>
#include <algorithm>
#include <limits>
#include <functional>
#include <initializer_list>
#include <cstdint>
#include <cstdio>
typedef char TCHAR;
#define TEXT(x) x
#define HOLLYRACER_API
#define USTRUCT(...)
#define UCLASS(...)
#define UPROPERTY(...)
#define UFUNCTION(...)
#define GENERATED_BODY()
#define UE_ARRAY_COUNT(a) (int32)(sizeof(a) / sizeof((a)[0]))
typedef int32_t int32; typedef uint32_t uint32; typedef uint8_t uint8;
constexpr float PI = 3.14159265358979323846f;
enum EForceInit { ForceInit };
template <class T> struct TNumericLimits { static constexpr T Max() { return std::numeric_limits<T>::max(); } };

struct FString : std::string { using std::string::string; FString() {} FString(const std::string& s) : std::string(s) {} bool IsEmpty() const { return empty(); } const char* operator*() const { return c_str(); } };

template <class T> struct TArray : std::vector<T>
{
	using std::vector<T>::vector;
	int32 Num() const { return (int32)this->size(); }
	int32 Add(const T& v) { this->push_back(v); return Num() - 1; }
	void Reset() { this->clear(); }
	void SetNum(int32 n) { this->resize(n); }
	bool IsValidIndex(int32 i) const { return i >= 0 && i < Num(); }
	void RemoveAtSwap(int32 i) { (*this)[i] = this->back(); this->pop_back(); }
	void RemoveAt(int32 i) { this->erase(this->begin() + i); }
	T* GetData() { return this->data(); } const T* GetData() const { return this->data(); }
	template <class P> void Sort(P p) { std::stable_sort(this->begin(), this->end(), p); }
	int32 IndexOfByKey(const T& k) const { for (int32 i = 0; i < Num(); ++i) if ((*this)[i] == k) return i; return -1; }
	template <class P> const T* FindByPredicate(P p) const { for (auto& v : *this) if (p(v)) return &v; return nullptr; }
};

template <class K, class V> struct TMap : std::map<K, V> { const V* Find(const K& k) const { auto it = this->find(k); return it == this->end() ? nullptr : &it->second; } void Add(const K& k, const V& v) { (*this)[k] = v; } };

struct FVector2D
{
	double X = 0, Y = 0;
	FVector2D() {} FVector2D(double x, double y) : X(x), Y(y) {}
	static const FVector2D ZeroVector;
	FVector2D operator+(const FVector2D& o) const { return { X + o.X, Y + o.Y }; } FVector2D operator-(const FVector2D& o) const { return { X - o.X, Y - o.Y }; }
	FVector2D operator*(double s) const { return { X * s, Y * s }; } FVector2D operator/(double s) const { return { X / s, Y / s }; }
	FVector2D& operator+=(const FVector2D& o) { X += o.X; Y += o.Y; return *this; } FVector2D& operator-=(const FVector2D& o) { X -= o.X; Y -= o.Y; return *this; }
	double SizeSquared() const { return X * X + Y * Y; } double Size() const { return std::sqrt(SizeSquared()); }
	FVector2D GetSafeNormal() const { double l = Size(); return l > 1e-8 ? *this / l : FVector2D(); }
	static double DotProduct(const FVector2D& a, const FVector2D& b) { return a.X * b.X + a.Y * b.Y; }
	static double Distance(const FVector2D& a, const FVector2D& b) { return (a - b).Size(); }
	static double DistSquared(const FVector2D& a, const FVector2D& b) { return (a - b).SizeSquared(); }
};
inline const FVector2D FVector2D::ZeroVector{};
inline FVector2D operator*(double s, const FVector2D& v) { return v * s; }

struct FBox2D
{
	FVector2D Min, Max; bool bValid = false;
	FBox2D() {} explicit FBox2D(EForceInit) {}
	FBox2D& operator+=(const FVector2D& p) { if (!bValid) { Min = Max = p; bValid = true; } else { Min.X = std::min(Min.X, p.X); Min.Y = std::min(Min.Y, p.Y); Max.X = std::max(Max.X, p.X); Max.Y = std::max(Max.Y, p.Y); } return *this; }
	FVector2D GetCenter() const { return (Min + Max) * 0.5; } FVector2D GetSize() const { return Max - Min; }
};

struct FLinearColor { float R = 0, G = 0, B = 0, A = 1; static const FLinearColor White, Gray, Green, Red; };
inline const FLinearColor FLinearColor::White{ 1, 1, 1, 1 }; inline const FLinearColor FLinearColor::Gray{ .5f, .5f, .5f, 1 };
inline const FLinearColor FLinearColor::Green{ 0, 1, 0, 1 }; inline const FLinearColor FLinearColor::Red{ 1, 0, 0, 1 };

struct FMath
{
	template <class T> static T Min(T a, T b) { return a < b ? a : b; } template <class T> static T Max(T a, T b) { return a > b ? a : b; }
	template <class T> static T Clamp(T v, T a, T b) { return v < a ? a : v > b ? b : v; }
	template <class T> static T Abs(T v) { return v < 0 ? -v : v; } template <class T> static T Square(T v) { return v * v; }
	template <class T> static T Sign(T v) { return v > 0 ? (T)1 : v < 0 ? (T)-1 : (T)0; }
	static float Cos(float v) { return std::cos(v); } static float Sin(float v) { return std::sin(v); } static float Exp(float v) { return std::exp(v); }
	static double Atan2(double y, double x) { return std::atan2(y, x); } static float Sqrt(float v) { return std::sqrt(v); } static float Pow(float a, float b) { return std::pow(a, b); }
	static float Fmod(float a, float b) { return std::fmod(a, b); } static int32 RoundToInt(float v) { return (int32)std::lround(v); }
	static bool IsFinite(double v) { return std::isfinite(v); }
	static float UnwindRadians(float a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
	template <class T, class U> static T Lerp(const T& a, const T& b, U t) { return a + (b - a) * t; }
};
