
import cloudinary from '../config/cloudinary.js'

export default function uploadToCloudinary(file, folder = 'neuro/employees') {
  return new Promise((resolve, reject) => {
    const resourceType = file.mimetype === 'application/pdf' ||
      file.mimetype.includes('wordprocessingml')
      ? 'raw'
      : 'image'

    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        access_mode: 'authenticated',
        type: 'authenticated',
      },
      (error, result) => {
        if (error) return reject(error)

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type,
          originalName: file.originalname,
        })
      }
    )

    stream.end(file.buffer)
  })
}