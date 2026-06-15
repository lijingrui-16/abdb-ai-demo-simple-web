import axios, { type InternalAxiosRequestConfig, type AxiosResponse } from 'axios'
// import { useLoginStore } from '@/stores/login'

function getToken(_config: any) {
  // const store = useLoginStore()
  // config.headers['Freedo-CIM-Authorization'] = store.token
}

const http: any = axios.create({
  timeout: 60000, // 60s
  // baseURL: '/api',
})

// [ext] axios request interceptors
http.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    return config
  },
  (err: any) => {
    return Promise.reject(err)
  },
)

// [ext] axios response interceptors
http.interceptors.response.use(
  (resp: AxiosResponse) => {
    if (resp.status == 200) {
      if (resp.data.success) return resp.data.data
      else return resp.data
    }
    return Promise.reject(resp.data)
  },
  (err: any) => {
    return Promise.reject(err)
  },
)

http.get = function (url: string, params: any, needToken: boolean = true, signal?: AbortSignal) {
  let config: Record<string, unknown> = {
    method: 'GET',
    url: url,
    params: params, // params:{ key : value}
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'application/xxxx-form; charset=UTF-8',
    },
    responseType: 'json',
  }
  if (signal) {
    config.signal = signal
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

http.post = function (url: string, obj: any, needToken: boolean = true) {
  let config = {
    method: 'POST',
    url: url,
    data: JSON.stringify(obj),
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
    },
    responseType: 'json',
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

http.postBlob = function (url: string, obj: any, needToken: boolean = true) {
  let config = {
    method: 'POST',
    url: url,
    data: JSON.stringify(obj),
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
    },
    responseType: 'blob',
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

http.postForm = function (url: string, obj: any, needToken: boolean = true) {
  let config: any = {
    method: 'POST',
    url: url,
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    responseType: 'json',
  }

  switch (Object.prototype.toString.call(obj)) {
    case '[object Object]': {
      let formData = new FormData()
      for (let key in obj) {
        formData.append(key, obj[key])
      }
      config.data = formData
      break
    }
    case '[object FormData]':
      config.data = obj
      break
  }

  if (needToken) {
    getToken(config)
  }
  return http(config)
}

http.put = function (url: string, obj: any, needToken: boolean = true) {
  let config = {
    method: 'PUT',
    url: url,
    data: JSON.stringify(obj), // change obj to json
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
    },
    responseType: 'json',
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

http.putForm = function (url: string, obj: any, needToken: boolean = true) {
  let config: any = {
    method: 'PUT',
    url: url,
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    responseType: 'json',
  }

  switch (Object.prototype.toString.call(obj)) {
    case '[object Object]': {
      let formData = new FormData()
      for (let key in obj) {
        formData.append(key, obj[key])
      }
      config.data = formData
      break
    }
    case '[object FormData]':
      config.data = obj
      break
  }

  if (needToken) {
    getToken(config)
  }
  return http(config)
}

http.delete = function (url: string, params: any, needToken: boolean = true) {
  let config = {
    method: 'DELETE',
    url: url,
    params: params, // params:{ key : value}
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'application/jsoncharset=UTF-8',
    },
    responseType: 'json',
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

// [export]
http.postForDownload = function (url: string, obj: any, needToken: boolean = true) {
  let config = {
    method: 'POST',
    url: url,
    data: JSON.stringify(obj),
    timeout: http.defaults.timeout,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
    },
    responseType: 'arraybuffer',
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

// [image/zip upload]
http.upload = function (
  url: string,
  obj: any,
  fileName: any,
  resType: string = 'json',
  needToken: boolean = true,
) {
  let formData = new FormData()
  for (let key in obj) {
    formData.append(key, obj[key], fileName[key])
  }
  let config = {
    method: 'POST',
    url: url,
    data: formData,
    timeout: http.defaults.timeout * (resType === 'blob' ? 5 : 1), // blob 5分钟
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    responseType: resType,
  }
  if (needToken) {
    getToken(config)
  }
  return http(config)
}

// [thumbnail get]
// http.thumbnail = function (url: string, needToken: boolean = true) {
//   if (!url) return
//   if (url.indexOf('http') > -1) return url

//   url = `${cim_v2}${url}`
//   if (needToken) {
//     const store = useLoginStore()
//     url += `${url.includes('?') ? '&' : '?'}Freedo-CIM-Authorization=${store.token}`
//   }
//   return url
// }

// [qualitative survey photo get]
http.getQualitativeSurveyPhotoUrl = function (filePath: string) {
  if (!filePath) return ''
  return `/liveapi/liveability/v2/api/qualitative-survey/photo?file=${encodeURIComponent(filePath)}`
}

export default http
