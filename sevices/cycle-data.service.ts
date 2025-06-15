import AsyncStorage from "@react-native-async-storage/async-storage";

const API_URL = "https://woost-backend-server.onrender.com/api/v1";

export const createCycleData = async (userId: string, cycleData: any) => {
  try {
    const token = await AsyncStorage.getItem("userToken");
    if (!token) throw new Error("Authentication token not found");

    // Remove isPredictionsEnabled field if it exists since backend doesn't support it
    const cleanedCycleData = { ...cycleData };
    delete cleanedCycleData.isPredictionsEnabled;

    console.log("Creating cycle data for user:", userId);
    console.log("Cleaned payload:", JSON.stringify(cleanedCycleData, null, 2));
    
    const response = await fetch(`${API_URL}/period/${userId}/monthly`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cleanedCycleData),
    });

    const contentType = response.headers.get("content-type");
    let data;
    
    if (contentType && contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      console.error("Non-JSON response received:", text);
      throw new Error("Server returned an invalid response format");
    }
    
    if (!response.ok) {
      // If the error is that the data already exists, this is a special case
      if (data.error && data.error.includes("already exists")) {
        throw new Error("Cycle data already exists");
      }
      throw new Error(data.error || "Failed to create cycle data");
    }
    
    return data;
  } catch (error: any) {
    console.error("Error creating cycle data:", error.message);
    throw error;
  }
};

export const getUserCycleData = async (userId: string) => {
  try {
    const token = await AsyncStorage.getItem("userToken");
    if (!token) throw new Error("Authentication token not found");

    console.log("🔍 GET DEBUG: Starting data retrieval for user:", userId);
    
    // Try the correct period endpoints
    const endpoints = [
      { url: `${API_URL}/period/${userId}/history`, name: "HISTORY GET" },
      { url: `${API_URL}/period/${userId}/monthly`, name: "MONTHLY GET" }
    ];
    
    for (const endpoint of endpoints) {
      try {
        console.log(`🔍 GET DEBUG: Trying ${endpoint.name} via ${endpoint.url}`);
        
        const response = await fetch(endpoint.url, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        console.log(`🔍 GET DEBUG: ${endpoint.name} response status:`, response.status);

        if (response.ok) {
          const contentType = response.headers.get("content-type");
          let data;
          
          if (contentType && contentType.includes("application/json")) {
            data = await response.json();
            console.log(`✅ GET DEBUG: ${endpoint.name} SUCCESS! Data:`, JSON.stringify(data, null, 2));
            return data;
          } else {
            const text = await response.text();
            console.error(`🔍 GET DEBUG: ${endpoint.name} returned non-JSON:`, text);
            continue; // Try next endpoint
          }
        } else {
          // Try to get error details but don't fail yet
          try {
            const errorData = await response.json();
            console.log(`❌ GET DEBUG: ${endpoint.name} failed with:`, errorData?.error || "Unknown error");
          } catch (e) {
            console.log(`❌ GET DEBUG: ${endpoint.name} failed with status:`, response.status);
          }
          continue; // Try next endpoint
        }
      } catch (endpointError: any) {
        console.error(`❌ GET DEBUG: ${endpoint.name} threw error:`, endpointError.message);
        continue; // Try next endpoint
      }
    }
    
    // If we get here, all endpoints failed
    console.error("❌ GET DEBUG: All endpoints failed");
    throw new Error("Failed to fetch cycle data from any endpoint");
    
  } catch (error: any) {
    console.error("❌ GET DEBUG: Complete failure:", error.message);
    throw error;
  }
};

export const updateCycleData = async (userId: string, cycleData: any) => {
  try {
    const token = await AsyncStorage.getItem("userToken");
    if (!token) throw new Error("Authentication token not found");

    // Remove isPredictionsEnabled field if it exists since backend doesn't support it
    const cleanedCycleData = { ...cycleData };
    delete cleanedCycleData.isPredictionsEnabled;

    console.log("Updating cycle data for user:", userId);
    console.log("Cleaned payload:", JSON.stringify(cleanedCycleData, null, 2));
    
    const response = await fetch(`${API_URL}/period/${userId}/monthly`, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cleanedCycleData),
    });

    const contentType = response.headers.get("content-type");
    let data;
    
    if (contentType && contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      console.error("Non-JSON response received:", text);
      throw new Error("Server returned an invalid response format");
    }
    
    if (!response.ok) {
      throw new Error(data.error || "Failed to update cycle data");
    }
    
    return data;
  } catch (error: any) {
    console.error("Error updating cycle data:", error.message);
    throw error;
  }
};

export const upsertCycleData = async (userId: string, cycleData: any) => {
  try {
    const token = await AsyncStorage.getItem("userToken");
    if (!token) throw new Error("Authentication token not found");

    console.log("🔄 UPSERT DEBUG: Starting upsert process for user:", userId);
    console.log("🔄 UPSERT DEBUG: Payload:", JSON.stringify(cycleData, null, 2));
    
    // First try to update
    try {
      console.log("🔄 UPSERT DEBUG: Attempting UPDATE first via PATCH /cycle-data/${userId}");
      const updateResponse = await fetch(`${API_URL}/cycle-data/${userId}`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cycleData),
      });
      
      console.log("🔄 UPSERT DEBUG: UPDATE response status:", updateResponse.status);
      
      if (updateResponse.ok) {
        const result = await updateResponse.json();
        console.log("✅ UPSERT DEBUG: UPDATE succeeded via PATCH /cycle-data/${userId}");
        console.log("✅ UPSERT DEBUG: UPDATE result:", JSON.stringify(result, null, 2));
        return result;
      }
      
      console.log("❌ UPSERT DEBUG: UPDATE failed, status:", updateResponse.status);
      // If update fails with 404, try to create
      if (updateResponse.status === 404) {
        throw new Error("Resource not found");
      } else {
        // Try to parse error response
        try {
          const errorData = await updateResponse.json();
          console.log("❌ UPSERT DEBUG: UPDATE error data:", errorData);
          throw new Error(errorData.error || "Failed to update cycle data");
        } catch (e) {
          throw new Error("Failed to update cycle data");
        }
      }
    } catch (updateError: any) {
      console.log("🔄 UPSERT DEBUG: Attempting CREATE as fallback via POST /cycle-data/${userId}");
      console.log("🔄 UPSERT DEBUG: UPDATE error was:", updateError?.message || updateError);
      
      // Try to create instead
      const createResponse = await fetch(`${API_URL}/cycle-data/${userId}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cycleData),
      });
      
      console.log("🔄 UPSERT DEBUG: CREATE response status:", createResponse.status);
      
      if (createResponse.ok) {
        const result = await createResponse.json();
        console.log("✅ UPSERT DEBUG: CREATE succeeded via POST /cycle-data/${userId}");
        console.log("✅ UPSERT DEBUG: CREATE result:", JSON.stringify(result, null, 2));
        return result;
      }
      
      // Handle specific create errors
      try {
        const errorData = await createResponse.json();
        console.log("❌ UPSERT DEBUG: CREATE error data:", errorData);
        
        // If data already exists, we might need to force an update
        if (errorData.error && errorData.error.includes("already exists")) {
          console.log("🔄 UPSERT DEBUG: Data exists but regular update failed. Trying FORCE UPDATE via PUT /cycle-data/${userId}/force");
          
          // Try a PUT request instead which might force an update
          const forceUpdateResponse = await fetch(`${API_URL}/cycle-data/${userId}/force`, {
            method: "PUT",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(cycleData),
          });
          
          console.log("🔄 UPSERT DEBUG: FORCE UPDATE response status:", forceUpdateResponse.status);
          
          if (forceUpdateResponse.ok) {
            const result = await forceUpdateResponse.json();
            console.log("✅ UPSERT DEBUG: FORCE UPDATE succeeded via PUT /cycle-data/${userId}/force");
            console.log("⚠️ UPSERT DEBUG: WARNING - Data saved to /force endpoint, may not be accessible via GET /cycle-data/${userId}");
            console.log("✅ UPSERT DEBUG: FORCE UPDATE result:", JSON.stringify(result, null, 2));
            return result;
          }
          
          const forceErrorData = await forceUpdateResponse.json();
          console.log("❌ UPSERT DEBUG: FORCE UPDATE failed with data:", forceErrorData);
          throw new Error(errorData.error || "Failed to create/update cycle data");
        }
        
        throw new Error(errorData.error || "Failed to create cycle data");
      } catch (e) {
        throw e instanceof Error ? e : new Error("Failed to create cycle data");
      }
    }
  } catch (error: any) {
    console.error("❌ UPSERT DEBUG: Complete failure:", error.message);
    throw error;
  }
};